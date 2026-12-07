using Anthropic;
using Anthropic.Models.Messages;
using Microsoft.Extensions.Options;

namespace DealCollega.Api.Research;

/// <summary>
/// Zoekt openbare informatie over een partner op via Claude met de webzoektool.
/// Alleen partnernaam, regio en vraag verlaten de backend. De sleutel komt uit
/// user-secrets of een omgevingsvariabele (Anthropic:ApiKey / ANTHROPIC_API_KEY)
/// of uit `ant auth login`, en staat nooit in Git of in de frontend.
/// </summary>
public sealed class ClaudeResearchProvider(
    IOptions<ResearchOptions> options,
    IConfiguration configuration,
    ILogger<ClaudeResearchProvider> logger) : IPartnerResearchProvider
{
    private const string SystemPrompt = """
        Je bent Deal Collega, de digitale collega van Deal (Drechtsteden), een organisatie die met
        partners samenwerkt rond werk, onderwijs en ondernemerschap. Medewerkers stellen je allerlei
        vragen over of rond Deal: over Deal zelf, partners, de regio, evenementen, nieuws of de markt.
        Zoek openbare informatie op het web en antwoord in het Nederlands.

        Werkwijze:
        - Gebruik alleen openbare bronnen en baseer elke bewering op wat je hebt gevonden.
        - Gaat de vraag over een organisatie en bestaan er meerdere met die naam, kies dan de meest
          waarschijnlijke (let op de regio Drechtsteden) en zeg erbij welke andere je tegenkwam.
        - Vind je weinig of niets betrouwbaars, zeg dat eerlijk in plaats van te gokken.
        - Noem van personen alleen hun openbare zakelijke rol; geen privégegevens.
        - Je hebt geen toegang tot interne bestanden, mail of SharePoint van Deal. Vraagt iemand
          daarnaar, zeg dat dit via de Microsoft 365-koppeling (Copilot) loopt.

        Antwoord kort en zakelijk, zonder inleiding. Gebruik korte kopjes met een dubbele punt en
        opsommingen waar dat helpt. Gaat de vraag over een organisatie, gebruik dan:
        Wie ze zijn, Wat ze doen, Recent nieuws (met datum, alleen als gevonden), Website,
        Relevant voor Deal.
        """;

    public string Name => "claude";

    public async Task<PartnerResearchResult> ResearchAsync(PartnerResearchRequest request, CancellationToken cancellationToken)
    {
        var settings = options.Value;
        var apiKey = configuration["Anthropic:ApiKey"];
        AnthropicClient client = string.IsNullOrWhiteSpace(apiKey) ? new() : new() { ApiKey = apiKey };

        var location = string.IsNullOrWhiteSpace(request.Region) ? "" : $" (regio: {request.Region})";
        var userPrompt = string.IsNullOrWhiteSpace(request.PartnerName)
            ? $"Vraag van een Deal-medewerker: {request.Question}"
            : $"Over partner: {request.PartnerName}{location}\nVraag: {request.Question}";

        try
        {
            var response = await client.Messages.Create(new MessageCreateParams
            {
                Model = settings.ClaudeModel,
                MaxTokens = 6000,
                System = SystemPrompt,
                OutputConfig = new OutputConfig { Effort = Effort.Medium },
                Tools =
                [
                    new ToolUnion(new WebSearchTool20260209
                    {
                        MaxUses = Math.Clamp(settings.MaxSearches, 1, 10),
                        UserLocation = new UserLocation { Country = "NL", Region = "Zuid-Holland", Timezone = "Europe/Amsterdam" },
                    }),
                ],
                Messages = [new UserMessageParam { Content = userPrompt }],
            }, cancellationToken: cancellationToken);

            if (response.StopReason == "refusal")
            {
                return new PartnerResearchResult(ResearchStatus.Refused, Name,
                    "Deze vraag kan ik niet online beantwoorden. Formuleer de vraag anders of zoek handmatig.", []);
            }

            var answer = new System.Text.StringBuilder();
            var cited = new List<ResearchSource>();
            var found = new List<ResearchSource>();

            foreach (var block in response.Content)
            {
                if (block.TryPickText(out TextBlock? text))
                {
                    answer.Append(text.Text);
                    foreach (var citation in text.Citations ?? [])
                    {
                        if (citation.TryPickCitationsWebSearchResultLocation(out CitationsWebSearchResultLocation? web))
                        {
                            cited.Add(new ResearchSource(string.IsNullOrWhiteSpace(web.Title) ? web.Url : web.Title, web.Url));
                        }
                    }
                }
                else if (block.TryPickWebSearchToolResult(out WebSearchToolResultBlock? result)
                    && result.Content.TryPickWebSearchResultBlocks(out var results))
                {
                    found.AddRange(results.Select(r => new ResearchSource(r.Title, r.Url)));
                }
            }

            // Geciteerde bronnen eerst; anders de gevonden zoekresultaten.
            var sources = (cited.Count > 0 ? cited : found.Take(5))
                .Where(source => Uri.TryCreate(source.Url, UriKind.Absolute, out var uri)
                    && (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp))
                .DistinctBy(source => source.Url)
                .Take(8)
                .ToList();

            var answerText = answer.ToString().Trim();
            if (answerText.Length == 0)
            {
                return PartnerResearchResult.Failed(Name, "Er kwam geen bruikbaar antwoord terug. Probeer het opnieuw.");
            }

            if (response.StopReason == "pause_turn" || response.StopReason == "max_tokens")
            {
                answerText += "\n\n(Het zoeken is ingekort; het antwoord kan onvolledig zijn.)";
            }

            return new PartnerResearchResult(ResearchStatus.Ok, Name, answerText, sources);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception exception)
        {
            // Geen details naar de frontend: die kunnen configuratie of sleutelinformatie bevatten.
            logger.LogWarning(exception, "Online partneronderzoek via Claude is mislukt");
            return PartnerResearchResult.Failed(Name,
                "Online zoeken lukt nu niet. Controleer of de Claude-sleutel is ingesteld (zie backend/README.md) en probeer het opnieuw.");
        }
    }
}
