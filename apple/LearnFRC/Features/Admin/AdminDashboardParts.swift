import SwiftUI

// The top of /admin: the frame of what's waiting on a person right now, the four standing
// totals in a frame with the honesty notes under it, and the table of standing totals.

// MARK: - Right now

/// The frame at the top of /admin: a figure and what it wants, one row each, and the links into
/// the inbox and the admin team at its foot.
struct AdminNowCard: View {
    let now: AdminDashboard.Now
    let isSuperAdmin: Bool

    var body: some View {
        PitFrame(title: "Right now", note: "Start here") {
            VStack(alignment: .leading, spacing: 0) {
                AdminNowRow(value: now.onlineNow, label: "People on the site right now", hint: "Active in the last few minutes", isLive: true)
                Rule()
                AdminNowRow(
                    value: now.openFeedback,
                    label: "Messages waiting for a reply",
                    hint: "\(now.feedbackTotal.formatted()) received in total"
                )
                // Super admins only: applications are the one thing nobody else can answer.
                if isSuperAdmin {
                    let waiting = now.pendingApplications ?? 0
                    Rule()
                    AdminNowRow(
                        value: waiting,
                        label: waiting == 1 ? "Admin team application waiting on you" : "Admin team applications waiting on you",
                        hint: "People asking to help run LearnFRC"
                    )
                }
                // Super admins only, and only while the site sends it (nil while classes are hidden).
                if isSuperAdmin, let teachers = now.pendingTeacherApplications {
                    Rule()
                    AdminNowRow(
                        value: teachers,
                        label: teachers == 1 ? "Teacher application to decide" : "Teacher applications to decide",
                        hint: "Accept or turn down on learnfrc.com"
                    )
                }
                Rule()
                AdminNowRow(value: now.pendingEdits, label: "Content edits to review")
                Rule()
                AdminNowRow(value: now.pendingSubmissions, label: "Lesson submissions to review")
            }
        } footer: {
            AdminFlowLayout(spacing: 24, lineSpacing: 0) {
                AdminLink(to: .feedback) {
                    Text("Open the feedback inbox")
                }
                .buttonStyle(.textLink)
                .accessibilityHint("Opens the feedback inbox")
                if isSuperAdmin {
                    AdminLink(to: .team) {
                        Text("Open the admin team")
                    }
                    .buttonStyle(.textLink)
                    .accessibilityHint("Opens the admin team desk")
                }
            }
        }
    }
}

/// One row of the frame: the figure, then what it wants and a quiet line under it. The live
/// reading (people online) has an LED that breathes while it's above zero.
struct AdminNowRow: View {
    let value: Int
    let label: String
    var hint: String?
    var isLive = false

    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        Group {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: 6) {
                    figure
                    words
                }
            } else {
                HStack(alignment: .firstTextBaseline, spacing: 16) {
                    figure
                        .frame(minWidth: 44, alignment: .leading)
                    words
                    Spacer(minLength: 0)
                }
            }
        }
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, minHeight: LF.Metrics.rowMinHeight, alignment: .leading)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: "\(value.formatted()) \(label)"))
        .accessibilityValue(hint ?? "")
    }

    private var figure: some View {
        Text(value.formatted())
            .font(LF.Fonts.display(28, relativeTo: .title).monospacedDigit())
            .tracking(28 * -0.025)
            .foregroundStyle(LF.Palette.ink)
            .lineLimit(1)
            .fixedSize()
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(alignment: .center, spacing: 8) {
                if isLive {
                    LED(value > 0, size: .small, pulse: true)
                }
                Text(label)
                    .font(LF.Fonts.body(15, weight: .medium, relativeTo: .subheadline))
                    .foregroundStyle(LF.Palette.ink)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let hint {
                Text(hint)
                    .lfText(.small)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

// MARK: - How far it has got

/// "How far it has got": the four totals over the whole history of the site, as a figure strip
/// in a frame (four across on a regular column, two by two on a compact one, one column at the
/// accessibility sizes). Written once, never counted up.
struct AdminTotalsFrame: View {
    let stamps: [AdminDashboard.Stamp]
    let layout: AdminLayout

    private var figures: [FigureStrip.Item] {
        stamps.map { FigureStrip.Item(value: $0.value.formatted(), label: AdminText.sentence($0.label)) }
    }

    var body: some View {
        PitFrame(title: "How far it has got", note: "All time") {
            FigureStrip(figures: figures, size: layout.textColumn >= LF.Metrics.regularColumn ? .xl : .l)
        } footer: {
            Text("Totals over the whole history of the site, not a window. The notes under them say how far back each one can actually see.")
                .lfText(.small)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.vertical, 10)
        }
    }
}

// MARK: - Standing totals

/// "Standing totals": one card divided into columns, one ruled line per reading. Three across on
/// wide windows (the site turns over at 861pt), stacked on a phone, two on an open foldable with
/// the dividing rule on the fold.
struct AdminTallySheet: View {
    let columns: [AdminDashboard.TallyColumn]
    let layout: AdminLayout

    @Environment(\.pitMetrics) private var metrics

    var body: some View {
        let count = min(max(layout.tallyColumns, 1), max(columns.count, 1))
        PitCard(padding: 0) {
            if count == 1 {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(columns.enumerated()), id: \.offset) { index, column in
                        if index > 0 { Rule() }
                        AdminTallyColumn(column: column)
                            .padding(metrics.cardPadding)
                    }
                }
            } else {
                AdminColumnsLayout(columns: count, spacing: 0, crease: count == 2 ? sheetCrease : nil, stretchesRows: true) {
                    ForEach(Array(columns.enumerated()), id: \.offset) { index, column in
                        AdminTallyColumn(column: column)
                            .padding(metrics.cardPadding)
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                            .overlay(alignment: .leading) {
                                if index % count != 0 { Rule(.vertical) }
                            }
                            .overlay(alignment: .top) {
                                if index >= count { Rule() }
                            }
                    }
                }
            }
        }
    }

    /// The fold, narrowed to a hairline: the column rule sits on it with no gap either side.
    private var sheetCrease: AdminCrease? {
        guard let crease = layout.columnCrease else { return nil }
        let middle = (crease.minX + crease.maxX) / 2
        return AdminCrease(minX: middle, maxX: middle)
    }
}

/// One column of the card, headed by its name.
private struct AdminTallyColumn: View {
    let column: AdminDashboard.TallyColumn

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(AdminText.sentence(column.slug))
                .lfText(.h4)
                .fixedSize(horizontal: false, vertical: true)
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(column.rows.enumerated()), id: \.offset) { index, row in
                    if index > 0 { Rule() }
                    AdminTallyRow(row: row)
                        .padding(.top, index == 0 ? 0 : 12)
                        .padding(.bottom, 12)
                }
            }
            .padding(.top, 16)
        }
        .accessibilityElement(children: .contain)
    }
}

/// One reading: the label and what it covers on the left, the figure on the right.
private struct AdminTallyRow: View {
    let row: AdminDashboard.TallyColumn.Row

    private var printed: String { "\(row.value.formatted())\(row.suffix ?? "")" }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 16) {
            VStack(alignment: .leading, spacing: 3) {
                Text(row.label)
                    .font(LF.Fonts.body(15, relativeTo: .subheadline))
                    .foregroundStyle(LF.Palette.ink)
                    .fixedSize(horizontal: false, vertical: true)
                if let hint = row.hint {
                    Text(hint)
                        .lfText(.small)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Text(printed)
                .lfText(.figure)
                .fixedSize()
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(row.label)
        .accessibilityValue(row.hint.map { "\(printed), \($0)" } ?? printed)
    }
}

// MARK: - Recent activity

/// Newest members and recent completions, side by side when there's room.
struct AdminActivityLists: View {
    let activity: AdminDashboard.Activity
    let isLargeText: Bool

    var body: some View {
        AdminColumnsLayout(isLargeText ? .fixed(1) : .adaptive(minColumnWidth: 240), spacing: 32, rowSpacing: 28) {
            VStack(alignment: .leading, spacing: 12) {
                AdminSubhead("Newest members")
                if activity.newestMembers.isEmpty {
                    Text("No signups yet.").lfText(.small).padding(.vertical, 4)
                } else {
                    rows(activity.newestMembers.prefix(8).map { member in
                        (
                            primary: member.username.map { "@\($0)" } ?? "New member",
                            secondary: member.teamNumber.map { "Team \($0)" },
                            date: member.createdAt
                        )
                    })
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel("Newest members")

            VStack(alignment: .leading, spacing: 12) {
                AdminSubhead("Recent completions")
                if activity.recentCompletions.isEmpty {
                    Text("No completions yet.").lfText(.small).padding(.vertical, 4)
                } else {
                    rows(activity.recentCompletions.prefix(8).map { completion in
                        (primary: completion.user, secondary: completion.lesson, date: completion.at)
                    })
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel("Recent completions")
        }
    }

    private func rows(_ items: [(primary: String, secondary: String?, date: Date?)]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(items.enumerated()), id: \.offset) { index, item in
                if index > 0 { Rule() }
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Group {
                        if let secondary = item.secondary, !secondary.isEmpty {
                            Text("\(Text(item.primary)) \(Text(secondary).foregroundStyle(LF.Palette.muted))")
                        } else {
                            Text(item.primary)
                        }
                    }
                    .font(LF.Fonts.body(15, relativeTo: .subheadline))
                    .foregroundStyle(LF.Palette.ink)
                    .lineLimit(3)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    LabelText(AdminText.ago(item.date, ago: false))
                        .monospacedDigit()
                        .fixedSize()
                }
                .padding(.top, index == 0 ? 0 : 10)
                .padding(.bottom, 10)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text(verbatim: [item.primary, item.secondary].compactMap { $0 }.joined(separator: ", ")))
                .accessibilityValue(AdminText.spokenAgo(item.date))
            }
        }
    }
}
