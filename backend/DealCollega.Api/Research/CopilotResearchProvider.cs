using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Extensions.Options;
using Microsoft.Identity.Client;

namespace DealCollega.Api.Research;

/// <summary>
/// Instellingen voor Microsoft 365 Copilot. TenantId, ClientId en ClientSecret komen uit
/// user-secrets of een kluis van Deal, nooit uit Git.
/// </summary>
public sealed class CopilotOptions
{
    public const string SectionName = "Copilot";

    public string? TenantId { get; set; }
    public string? ClientId { get; set; }
    public string? ClientSecret { get; set; }
    public string TimeZone { get; set; } = "Europe/Amsterdam";
    public bool EnableWebSearch { get; set; } = true;
    public string GraphBaseUrl { get; set; } = "https://graph.microsoft.com/beta";

    public bool IsComplete =>
        !string.IsNullOrWhiteSpace(TenantId) && !string.IsNullOrWhiteSpace(ClientId) && !string.IsNullOrWhiteSpace(ClientSecret);
}

/// <summary>
/// Online partneronderzoek via de Microsoft 365 Copilot Chat API (Microsoft Graph, /beta).
/// De API werkt alleen namens een ingelogde medewerker met een Copilot-licentie (delegated):
/// de frontend stuurt het Entra-token van de medewerker mee, de backend wisselt dat
/// via on-behalf-of in voor een Graph-token. Alles blijft binnen de Microsoft 365-tenant van Deal.
/// </summary>
public sealed class CopilotResearchProvider(
    IOptions<CopilotOptions> options,
    IHttpContextAccessor httpContextAccessor,
    IHttpClientFactory httpClientFactory,
    ILogger<CopilotResearchProvider> logger) : IPartnerResearchProvider
{
    private static readonly string[] GraphScopes = ["https://graph.microsoft.com/.default"];
    private readonly Lazy<IConfidentialClientApplication?> confidentialClient = new(() =>
    {
        var settings = options.Value;
        return settings.IsComplete
            ? ConfidentialClientApplicationBuilder.Create(settings.ClientId)
                .WithClientSecret(settings.ClientSecret)
                .WithTenantId(settings.TenantId)
                .Build()
            : null;
    });

    public string Name => "copilot";

    public async Task<PartnerResearchResult> ResearchAsync(PartnerResearchRequest request, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        if (confidentialClient.Value is not { } client)
        {
            return PartnerResearchResult.NotConfigured(Name,
                "Copilot is gekozen, maar de koppeling met Microsoft 365 van Deal is nog niet ingericht. " +
                "IT Deal levert de app-registratie (zie docs/copilot-aanvraag-it.md).");
        }

        var userToken = ReadBearerToken();
        if (userToken is null)
        {
            return new PartnerResearchResult(ResearchStatus.SignInRequired, Name,
                "Log in met je Deal-account (Microsoft 365) om online te zoeken via Copilot.", []);
        }

        try
        {
            var graphToken = await client
                .AcquireTokenOnBehalfOf(GraphScopes, new UserAssertion(userToken))
                .ExecuteAsync(cancellationToken);

            var http = httpClientFactory.CreateClient(nameof(CopilotResearchProvider));
            http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", graphToken.AccessToken);
            var baseUrl = settings.GraphBaseUrl.TrimEnd('/');

            using var createResponse = await http.PostAsync($"{baseUrl}/copilot/conversations", JsonContent(new JsonObject()), cancellationToken);
            if (!createResponse.IsSuccessStatusCode) return FromHttpError(createResponse.StatusCode);
            var conversation = JsonNode.Parse(await createResponse.Content.ReadAsStringAsync(cancellationToken));
            var conversationId = conversation?["id"]?.GetValue<string>();
            if (string.IsNullOrWhiteSpace(conversationId))
            {
                return PartnerResearchResult.Failed(Name, "Copilot gaf geen gesprek terug. Probeer het opnieuw.");
            }

            var body = new JsonObject
            {
                ["message"] = new JsonObject { ["text"] = BuildPrompt(request) },
                ["locationHint"] = new JsonObject { ["timeZone"] = settings.TimeZone },
                ["contextualResources"] = new JsonObject
                {
                    ["webContext"] = new JsonObject { ["isWebEnabled"] = settings.EnableWebSearch },
                },
            };

            using var chatResponse = await http.PostAsync(
                $"{baseUrl}/copilot/conversations/{Uri.EscapeDataString(conversationId)}/chat", JsonContent(body), cancellationToken);
            if (!chatResponse.IsSuccessStatusCode) return FromHttpError(chatResponse.StatusCode);

            return ParseChatResponse(await chatResponse.Content.ReadAsStringAsync(cancellationToken));
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (MsalUiRequiredException exception)
        {
            logger.LogInformation(exception, "Copilot: opnieuw inloggen of toestemming nodig");
            return new PartnerResearchResult(ResearchStatus.SignInRequired, Name,
                "Je sessie is verlopen of er ontbreekt toestemming voor Copilot. Log opnieuw in met je Deal-account.", []);
        }
        catch (Exception exception)
        {
            logger.LogWarning(exception, "Online partneronderzoek via Copilot is mislukt");
            return PartnerResearchResult.Failed(Name, "Online zoeken via Copilot lukt nu niet. Probeer het later opnieuw.");
        }
    }

    public PartnerResearchResult ParseChatResponse(string json)
    {
        var root = JsonNode.Parse(json);
        // Het antwoord is het laatste bericht van Copilot in het gesprek.
        var answer = root?["messages"]?.AsArray()
            .LastOrDefault(message => message?["@odata.type"]?.GetValue<string>()?.EndsWith("copilotConversationResponseMessage") == true);
        var text = answer?["text"]?.GetValue<string>()?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            return PartnerResearchResult.Failed(Name, "Copilot gaf geen bruikbaar antwoord. Probeer het opnieuw.");
        }

        var sources = (answer?["attributions"]?.AsArray() ?? [])
            .Select(attribution => (
                Url: attribution?["seeMoreWebUrl"]?.GetValue<string>(),
                Title: attribution?["providerDisplayName"]?.GetValue<string>()))
            .Where(item => Uri.TryCreate(item.Url, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps)
            .Select(item => new ResearchSource(string.IsNullOrWhiteSpace(item.Title) ? new Uri(item.Url!).Host : item.Title!, item.Url!))
            .DistinctBy(source => source.Url)
            .Take(8)
            .ToList();

        return new PartnerResearchResult(ResearchStatus.Ok, Name, text, sources);
    }

    internal static string BuildPrompt(PartnerResearchRequest request)
    {
        var region = string.IsNullOrWhiteSpace(request.Region) ? "" : $" (regio: {request.Region})";
        var subject = string.IsNullOrWhiteSpace(request.PartnerName)
            ? ""
            : $"\nDe vraag gaat over de partnerorganisatie \"{request.PartnerName}\"{region}. Bestaan er meerdere organisaties met deze naam, kies de meest waarschijnlijke en noem de andere.";
        return $"""
            Je bent Deal Collega, de digitale collega van Deal (Drechtsteden). Beantwoord de vraag van deze medewerker in het Nederlands.
            Gebruik wat relevant is uit SharePoint, Outlook en Teams van Deal en uit openbare webbronnen, en vermeld waar je informatie vandaan komt.
            Vind je weinig betrouwbaars, zeg dat eerlijk in plaats van te gokken. Noem van externe personen alleen hun zakelijke rol.
            Antwoord kort en zakelijk, met korte kopjes en opsommingen waar dat helpt.{subject}

            Vraag: {request.Question}
            """;
    }

    private string? ReadBearerToken()
    {
        var header = httpContextAccessor.HttpContext?.Request.Headers.Authorization.ToString();
        return header is not null && header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)
            ? header["Bearer ".Length..].Trim() is { Length: > 0 } token ? token : null
            : null;
    }

    private PartnerResearchResult FromHttpError(HttpStatusCode statusCode)
    {
        logger.LogWarning("Copilot Chat API gaf status {StatusCode}", (int)statusCode);
        return statusCode switch
        {
            HttpStatusCode.Unauthorized => new PartnerResearchResult(ResearchStatus.SignInRequired, Name,
                "Log opnieuw in met je Deal-account om Copilot te gebruiken.", []),
            HttpStatusCode.Forbidden => PartnerResearchResult.Failed(Name,
                "Je account heeft (nog) geen toegang tot Microsoft 365 Copilot. Vraag IT Deal om een Copilot-licentie of de juiste rechten."),
            HttpStatusCode.TooManyRequests => PartnerResearchResult.Failed(Name,
                "Copilot is even druk. Probeer het over een minuut opnieuw."),
            _ => PartnerResearchResult.Failed(Name, "Online zoeken via Copilot lukt nu niet. Probeer het later opnieuw."),
        };
    }

    private static StringContent JsonContent(JsonNode node) =>
        new(node.ToJsonString(new JsonSerializerOptions()), System.Text.Encoding.UTF8, "application/json");
}
