namespace DealCollega.Api.Research;

public sealed class UnconfiguredResearchProvider : IPartnerResearchProvider
{
    public string Name => "none";

    public Task<PartnerResearchResult> ResearchAsync(PartnerResearchRequest request, CancellationToken cancellationToken) =>
        Task.FromResult(PartnerResearchResult.NotConfigured(
            Name,
            "Online zoeken is nog niet ingesteld. Kies in de backend een onderzoeksbron " +
            "(Research:Provider = claude of copilot) nadat het AI-beleid van Deal is gecontroleerd."));
}

/// <summary>
/// Plaatshouder voor Microsoft Copilot. Wordt gebouwd zodra Deal de Microsoft 365-omgeving,
/// Entra-app-registratie en het AI-beleid heeft vastgesteld. Maakt nu geen verbinding.
/// </summary>
public sealed class CopilotResearchProvider : IPartnerResearchProvider
{
    public string Name => "copilot";

    public Task<PartnerResearchResult> ResearchAsync(PartnerResearchRequest request, CancellationToken cancellationToken) =>
        Task.FromResult(PartnerResearchResult.NotConfigured(
            Name,
            "De Microsoft Copilot-koppeling is voorbereid maar nog niet gebouwd. " +
            "Online zoeken werkt zodra Deal de Copilot-toegang binnen Microsoft 365 heeft ingericht."));
}
