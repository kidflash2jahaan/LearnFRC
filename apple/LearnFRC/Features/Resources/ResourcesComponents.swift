import SwiftUI

// The pieces of the resources page: the contents list in the hero, one shelf of the toolbox
// (`ShelfBin` on the site), the works cited, and one outside link.

// MARK: - Contents

/// The hero's contents list: each shelf's name and its count as a row that jumps to it.
struct ResourcesShelfContents: View {
    let shelves: [ResourcesPage.Shelf]
    let onSelect: (ResourcesPage.Shelf) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            LabelText("On the shelves")
                .accessibilityAddTraits(.isHeader)
            PitRows {
                ForEach(Array(shelves.enumerated()), id: \.element.id) { index, shelf in
                    Button {
                        onSelect(shelf)
                    } label: {
                        HStack(alignment: .firstTextBaseline, spacing: 12) {
                            Text(shelf.category)
                                .font(LF.Fonts.body(16, weight: .medium, relativeTo: .callout))
                                .foregroundStyle(LF.Palette.ink)
                                .multilineTextAlignment(.leading)
                                .fixedSize(horizontal: false, vertical: true)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            LabelText(LearnFormat.plural(shelf.links.count, "link", "links"))
                                .fixedSize()
                            PitArrow(.forward, size: 16)
                                .foregroundStyle(LF.Palette.muted)
                        }
                        .padding(.horizontal, 4)
                    }
                    .buttonStyle(.row)
                    .accessibilityLabel("Shelf \(index + 1), \(shelf.category)")
                    .accessibilityValue(LearnFormat.plural(shelf.links.count, "link", "links"))
                    .accessibilityHint("Jumps to the shelf")
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Shelves on this page")
    }
}

// MARK: - A shelf

/// One shelf of the toolbox as a card: its name, how many links, what it's for, then the
/// links as rows.
struct ResourcesShelfBin: View {
    let shelf: ResourcesPage.Shelf
    let index: Int
    let layout: LearnLayout

    var body: some View {
        PitCard {
            LearnWholeWords(text: shelf.category) { string in
                Text(string)
                    .lfText(.h3)
                    .fixedSize(horizontal: false, vertical: true)
            }
            LabelText(LearnFormat.plural(shelf.links.count, "link", "links"))
                .padding(.top, 6)

            if !shelf.blurb.isEmpty {
                Text(Undash.plain(shelf.blurb))
                    .lfText(.small)
                    .fixedSize(horizontal: false, vertical: true)
                    .learnMeasure(54)
                    .padding(.top, 10)
            }

            PitRows {
                ForEach(shelf.links) { link in
                    ResourcesLinkRow(link: link, wide: layout.isRegular)
                }
            }
            .padding(.top, 16)
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(shelf.category)
    }
}

// MARK: - One link

/// One outside link: the title, the host it goes to, and the out arrow. The whole row is the
/// target, at least 44pt tall, and it opens in the in-app browser (the page's `openURL`).
struct ResourcesLinkRow: View {
    let link: ResourcesPage.Link
    /// Title and host side by side (iPad, Mac); stacked on a phone.
    var wide: Bool
    var titleWeight: Font.Weight = .medium

    @Environment(\.openURL) private var openURL

    var body: some View {
        Button {
            openURL(link.url)
        } label: {
            HStack(alignment: wide ? .firstTextBaseline : .top, spacing: 16) {
                Group {
                    if wide {
                        HStack(alignment: .firstTextBaseline, spacing: 20) {
                            title.frame(maxWidth: .infinity, alignment: .leading)
                            host.frame(maxWidth: 240, alignment: .trailing)
                        }
                    } else {
                        VStack(alignment: .leading, spacing: 3) {
                            title
                            host
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                PitArrow(.out, size: 16)
                    .foregroundStyle(LF.Palette.muted)
                    .padding(.top, wide ? 0 : 3)
            }
            .padding(.horizontal, 4)
        }
        .buttonStyle(.row)
        .accessibilityLabel(link.title)
        .accessibilityValue(link.host)
        .accessibilityHint("Opens \(link.host) in the browser")
        .accessibilityAddTraits(.isLink)
        .accessibilityRemoveTraits(.isButton)
        #if os(macOS)
        .pointerStyle(.link)
        .help(link.url.absoluteString)
        #endif
    }

    private var title: some View {
        Text(Undash.plain(link.title))
            .font(LF.Fonts.body(16, weight: titleWeight, relativeTo: .callout))
            .lineHeight(.multiple(factor: 1.35))
            .foregroundStyle(LF.Palette.ink)
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
    }

    private var host: some View {
        Text(link.host)
            .lfText(.small)
            .multilineTextAlignment(wide ? .trailing : .leading)
            .lineLimit(2)
            .truncationMode(.middle)
    }
}

// MARK: - Works cited

/// "What the lessons are built on": every department's sources, the first six of each with
/// the full count beside the name, the way the site's table trims them.
struct ResourcesWorksCited: View {
    let page: ResourcesPage
    let layout: LearnLayout

    @Environment(\.pitMetrics) private var metrics

    private var departments: [ResourcesPage.DepartmentSources] { page.departmentsWithSources }
    private var perDepartment: Int { page.sourcesPerDepartment }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let pages = layout.pages {
                LearnSpreadRule(pages: pages)
            } else {
                Rule()
            }
            let header = LearnSectionHeader(
                title: "What the lessons are built on",
                lead: "Every lesson is drafted from published references and checked by hand. These are them, department by department, so you can check the original. Long lists show the first \(perDepartment)."
            )
            let figures = Group {
                Figure(value: page.totalSources.formatted(), label: "Cited sources", size: .l)
                Figure(value: departments.count.formatted(), label: departments.count == 1 ? "Department" : "Departments", size: .l)
            }
            Group {
                if let pages = layout.pages {
                    // The heading on one page, the counts on the other.
                    LearnSpread(pages: pages, alignment: .bottom) {
                        header
                    } trailing: {
                        if !departments.isEmpty {
                            HStack(alignment: .top, spacing: 32) { figures }
                        }
                    }
                } else {
                    VStack(alignment: .leading, spacing: 28) {
                        header
                        if !departments.isEmpty {
                            ViewThatFits(in: .horizontal) {
                                HStack(alignment: .top, spacing: 40) { figures }
                                VStack(alignment: .leading, spacing: 20) { figures }
                            }
                        }
                    }
                }
            }
            .padding(.top, metrics.sectionGap / 1.4)

            if departments.isEmpty {
                PitEmptyState(title: "No citations listed yet",
                              message: "The list fills in as each department's lessons are published. The shelves above are complete either way.")
                    .frame(maxWidth: min(560, layout.pages?.leading ?? 560), alignment: .leading)
                    .padding(.top, 28)
            } else if let pages = layout.pages {
                // Department by department down both pages, each under the shorter one.
                LearnFoldColumns(pages: pages, fill: .balanced, spacing: 8) {
                    ForEach(departments) { department in
                        group(department, wide: false)
                    }
                }
                .padding(.top, 28)
            } else {
                table.padding(.top, 28)
            }
        }
    }

    private var table: some View {
        VStack(alignment: .leading, spacing: 0) {
            // The table's column heads, printed once like the site's `thead`.
            if layout.isRegular {
                HStack {
                    LabelText("Source")
                    Spacer()
                    LabelText("Host")
                }
                .padding(.horizontal, 4)
                .padding(.bottom, 10)
                .accessibilityHidden(true)
                Rule(color: LF.Palette.lineStrong)
            }
            ForEach(departments) { department in
                group(department, wide: layout.isRegular)
            }
        }
        .frame(maxWidth: 900, alignment: .leading)
    }

    private func group(_ department: ResourcesPage.DepartmentSources, wide: Bool) -> some View {
        let shown = Array(department.sources.prefix(perDepartment))
        let trim = department.total > perDepartment
            ? "\(perDepartment) of \(department.total)"
            : "\(department.total) cited"
        return VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(department.name)
                    .lfText(.h4)
                    .fixedSize(horizontal: false, vertical: true)
                LabelText(trim)
                    .fixedSize()
            }
            .padding(.top, 28)
            .padding(.bottom, 10)
            .accessibilityElement(children: .combine)
            .accessibilityLabel("\(department.name), \(trim)")
            .accessibilityAddTraits(.isHeader)

            PitRows {
                ForEach(Array(shown.enumerated()), id: \.offset) { _, source in
                    ResourcesLinkRow(link: source, wide: wide, titleWeight: .medium)
                }
            }
        }
    }
}

// MARK: - Loading

/// Skeletons shaped like the page while it comes down for the first time.
struct ResourcesLoadingBlock: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            SkeletonBlock(height: 36, width: 280)
            SkeletonBlock(height: 18)
            SkeletonBlock(height: 18, width: 220)
            ForEach(0..<3, id: \.self) { _ in
                SkeletonBlock(height: 150)
                    .padding(.top, 10)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Loading the resources")
    }
}

// MARK: - Preview data

/// The site's toolbox and a few real citations, for previews.
enum ResourcesPreviewData {
    private static func link(_ title: String, _ url: String) -> ResourcesPage.Link {
        ResourcesPage.Link(title: title, url: URL(string: url)!)
    }

    static let page = ResourcesPage(
        shelves: [
            .init(category: "Official FIRST", blurb: "The manual, season materials, and game tools straight from FIRST.", links: [
                link("FIRST Robotics Competition", "https://www.firstinspires.org/robotics/frc"),
                link("FRC Game & Season Materials", "https://www.firstinspires.org/resource-library/frc/competition-manual-qa-system"),
                link("Systemcore, the 2027 robot controller", "https://www.firstinspires.org/community-blog/2026-systemcore-pricing-and-availability"),
                link("2027 FIRST Driver Station (Systemcore)", "https://wpilib.org/blog/the-2027-first-driver-station"),
                link("FRC Driver Station & Game Tools (roboRIO robots)", "https://docs.wpilib.org/en/stable/docs/zero-to-robot/step-2/frc-game-tools.html"),
            ]),
            .init(category: "Software & Programming", blurb: "WPILib and the vision, path, and trajectory tools your code leans on.", links: [
                link("WPILib Documentation", "https://docs.wpilib.org"),
                link("PathPlanner", "https://pathplanner.dev"),
                link("Choreo (trajectory tool)", "https://choreo.autos"),
                link("PhotonVision", "https://docs.photonvision.org"),
                link("Limelight Documentation", "https://docs.limelightvision.io"),
            ]),
            .init(category: "CAD & Design", blurb: "Model the robot before you cut metal. Free CAD, built for FRC.", links: [
                link("Onshape", "https://www.onshape.com"),
                link("FRCDesign.org, the Onshape FRC parts library (formerly MKCad)", "https://frcdesign.org"),
            ]),
            .init(category: "Hardware & Vendors", blurb: "Where the motors, gearboxes, and structure come from.", links: [
                link("REV Robotics", "https://www.revrobotics.com"),
                link("CTR Electronics (Phoenix)", "https://store.ctr-electronics.com"),
                link("AndyMark", "https://www.andymark.com"),
                link("WestCoast Products (WCP)", "https://wcproducts.com"),
            ]),
            .init(category: "Community & Data", blurb: "Forums and match data, the collective brain of the FRC world.", links: [
                link("Chief Delphi (forums)", "https://www.chiefdelphi.com"),
                link("The Blue Alliance", "https://www.thebluealliance.com"),
                link("Statbotics", "https://www.statbotics.io"),
            ]),
        ],
        departments: PreviewData.departments.map { department in
            ResourcesPage.DepartmentSources(
                slug: department.slug,
                name: department.name,
                sources: department.sources.map { ResourcesPage.Link(title: $0.title, url: $0.url) }
            )
        }
    )
}
