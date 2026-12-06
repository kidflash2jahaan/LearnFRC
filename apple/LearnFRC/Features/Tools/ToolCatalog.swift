import Foundation

/// The six calculators as learnfrc.com/tools lists them, in the site's order, with the
/// site's own words (`src/app/tools/page.tsx`).
///
/// `ask` is the question a person actually has, and `body` says what falls out the other
/// end, so nobody has to open a calculator to find out what it does.
nonisolated struct ToolInfo: Identifiable, Hashable, Sendable {
    let slug: String
    /// The tool's short name, the way the site's list and breadcrumb print it.
    let title: String
    let ask: String
    let body: String
    /// The "keep reading" links at the foot of the calculator (`ToolCTA related`).
    let related: [ToolRelatedLink]

    var id: String { slug }

    /// learnfrc.com/tools/<slug>, for Share and Handoff.
    var webPath: String { "tools/\(slug)" }
}

/// One "keep reading" link: a site path (`/blog/...`, `/tools/...`, `/guides`) and its label.
nonisolated struct ToolRelatedLink: Hashable, Sendable {
    let path: String
    let label: String
}

nonisolated enum ToolCatalog {
    static let budget = "frc-budget-calculator"
    static let gearRatio = "frc-gear-ratio-calculator"
    static let wireGauge = "frc-wire-gauge-calculator"
    static let tipping = "frc-tipping-calculator"
    static let currentBudget = "frc-current-budget"
    static let deflection = "frc-deflection-calculator"

    static let all: [ToolInfo] = [
        ToolInfo(
            slug: gearRatio,
            title: "Gear ratio",
            ask: "Is this ratio fast enough, and can it still push?",
            body: "Overall reduction, free and adjusted speed, torque at the wheel, pushing force against the traction limit, and whether the draw browns you out.",
            related: [
                ToolRelatedLink(path: "/blog/frc-gear-ratios-explained", label: "FRC gear ratios explained"),
                ToolRelatedLink(path: "/blog/frc-drivetrain-types", label: "FRC drivetrain types compared"),
                ToolRelatedLink(path: "/tools/frc-current-budget", label: "Current & brownout checker"),
            ]
        ),
        ToolInfo(
            slug: wireGauge,
            title: "Wire gauge & voltage drop",
            ask: "Is this wire thick enough, and is it legal?",
            body: "Round-trip voltage drop from Ohm's law, checked against the minimum gauge the manual sets for each breaker size.",
            related: [
                ToolRelatedLink(path: "/tools/frc-current-budget", label: "Current & brownout checker"),
                ToolRelatedLink(path: "/blog/frc-no-robot-code-driver-station-troubleshooting", label: "“No robot code” fixes"),
                ToolRelatedLink(path: "/guides", label: "All FRC guides"),
            ]
        ),
        ToolInfo(
            slug: currentBudget,
            title: "Current budget & brownout",
            ask: "Will it brown out when everything runs at once?",
            body: "Every motor against its own branch breaker, the total against the 120 A main, and the estimated bus voltage against the Systemcore or roboRIO brownout line.",
            related: [
                ToolRelatedLink(path: "/tools/frc-wire-gauge-calculator", label: "Wire gauge & voltage drop"),
                ToolRelatedLink(path: "/blog/frc-no-robot-code-driver-station-troubleshooting", label: "“No robot code” fixes"),
                ToolRelatedLink(path: "/guides", label: "All FRC guides"),
            ]
        ),
        ToolInfo(
            slug: tipping,
            title: "Tip-over & stability",
            ask: "How hard can we turn before two wheels lift?",
            body: "Track width, wheelbase and centre-of-gravity height give the tipping acceleration, the ramp angle, and whether you slide or tip first.",
            related: [
                ToolRelatedLink(path: "/tools/frc-current-budget", label: "Current & brownout checker"),
                ToolRelatedLink(path: "/tools/frc-wire-gauge-calculator", label: "Wire gauge & voltage drop"),
                ToolRelatedLink(path: "/guides", label: "All FRC guides"),
            ]
        ),
        ToolInfo(
            slug: deflection,
            title: "Structural deflection",
            ask: "Will this arm sag, or bend for good?",
            body: "Material, cross-section, span and load give the tip or centre sag, the bending stress, and a safety factor against yield.",
            related: [
                ToolRelatedLink(path: "/tools/frc-tipping-calculator", label: "Tip-over & stability"),
                ToolRelatedLink(path: "/blog/frc-elevator-arm-design-guide", label: "Elevator & arm design guide"),
                ToolRelatedLink(path: "/guides", label: "All FRC guides"),
            ]
        ),
        ToolInfo(
            slug: budget,
            title: "Team budget",
            ask: "What will the season actually cost?",
            body: "Itemise registration, the drive base, the control system, tools and travel, then print the sheet a sponsor will read.",
            related: [
                ToolRelatedLink(path: "/blog/frc-team-budget-worksheet", label: "FRC team budget worksheet"),
                ToolRelatedLink(path: "/blog/frc-sponsorship-letter-template", label: "Sponsorship letter template"),
                ToolRelatedLink(path: "/tools/frc-current-budget", label: "Current & brownout checker"),
            ]
        ),
    ]

    static func info(slug: String) -> ToolInfo? {
        let key = slug.lowercased()
        return all.first { $0.slug == key }
    }
}
