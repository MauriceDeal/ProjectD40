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
