using DealCollega.Api.Data;
using DealCollega.Api.Research;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<ResearchOptions>(builder.Configuration.GetSection(ResearchOptions.SectionName));
builder.Services.Configure<CopilotOptions>(builder.Configuration.GetSection(CopilotOptions.SectionName));
builder.Services.AddHttpContextAccessor();
builder.Services.AddHttpClient(nameof(CopilotResearchProvider), client => client.Timeout = TimeSpan.FromSeconds(90));
builder.Services.AddSingleton<UnconfiguredResearchProvider>();
builder.Services.AddSingleton<CopilotResearchProvider>();
builder.Services.AddSingleton<ClaudeResearchProvider>();
builder.Services.AddSingleton<IPartnerResearchProvider>(services =>
    services.GetRequiredService<IOptions<ResearchOptions>>().Value.Provider.Trim().ToLowerInvariant() switch
    {
        "claude" => services.GetRequiredService<ClaudeResearchProvider>(),
        "copilot" => services.GetRequiredService<CopilotResearchProvider>(),
        _ => services.GetRequiredService<UnconfiguredResearchProvider>(),
    });

var app = builder.Build();

app.MapGet("/api/health", () => Results.Ok(new { status = "ok", data = "demo" }));
app.MapGet("/api/partners", () => Results.Ok(PartnerTestData.All));

app.MapGet("/api/research/status", (IPartnerResearchProvider provider) =>
    Results.Ok(new { provider = provider.Name, configured = provider.Name != "none" }));

// Vragen aan Deal Collega die buiten het lokale dossier gaan (web; met Copilot ook SharePoint, Outlook en Teams).
// Accepteert alleen de vraag en optioneel partnernaam en regio; interne dossiergegevens worden niet doorgestuurd.
app.MapPost("/api/research", async (PartnerResearchRequest request, IPartnerResearchProvider provider, CancellationToken cancellationToken) =>
{
    var partnerName = string.IsNullOrWhiteSpace(request.PartnerName) ? null : request.PartnerName.Trim();
    var question = request.Question?.Trim() ?? "";
    var region = string.IsNullOrWhiteSpace(request.Region) ? null : request.Region.Trim();

    if (partnerName?.Length > 200 || question.Length is 0 or > 1000 || region?.Length > 100)
    {
        return Results.BadRequest(new { error = "Stel een vraag van maximaal 1000 tekens (partnernaam maximaal 200 tekens)." });
    }

    var result = await provider.ResearchAsync(new PartnerResearchRequest(partnerName, region, question), cancellationToken);
    return Results.Ok(result);
});

app.Run();
