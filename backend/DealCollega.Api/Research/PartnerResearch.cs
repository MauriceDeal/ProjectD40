namespace DealCollega.Api.Research;

/// <summary>
/// Vraag aan een externe onderzoeksbron. Bevat bewust alleen de partnernaam, optioneel een regio
/// en de vraag: interne notities, contactpersonen, contractwaarden en documenten gaan nooit mee.
/// </summary>
public sealed record PartnerResearchRequest(string PartnerName, string? Region, string Question);

public sealed record ResearchSource(string Title, string Url);

public static class ResearchStatus
{
    public const string Ok = "ok";
    public const string NotConfigured = "not-configured";
    public const string SignInRequired = "sign-in-required";
    public const string Refused = "refused";
    public const string Error = "error";
}

public sealed record PartnerResearchResult(
    string Status,
    string Provider,
    string Answer,
    IReadOnlyList<ResearchSource> Sources)
{
    public static PartnerResearchResult NotConfigured(string provider, string answer) =>
        new(ResearchStatus.NotConfigured, provider, answer, []);

    public static PartnerResearchResult Failed(string provider, string answer) =>
        new(ResearchStatus.Error, provider, answer, []);
}

/// <summary>
/// Vervangbare aansluiting voor online partneronderzoek. Nu: Claude met webzoeken.
/// Later: Microsoft Copilot binnen de Microsoft 365-omgeving van Deal.
/// </summary>
public interface IPartnerResearchProvider
{
    string Name { get; }

    Task<PartnerResearchResult> ResearchAsync(PartnerResearchRequest request, CancellationToken cancellationToken);
}

public sealed class ResearchOptions
{
    public const string SectionName = "Research";

    /// <summary>none | claude | copilot</summary>
    public string Provider { get; set; } = "none";

    public string ClaudeModel { get; set; } = "claude-opus-5-5";

    public int MaxSearches { get; set; } = 5;
}
