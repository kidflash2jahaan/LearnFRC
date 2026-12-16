import Foundation

/// Calls the website's `/api/app/*` routes (and the existing guest-progress route).
///
/// Per-user routes get `Authorization: Bearer <access token>` from the current
/// Supabase session, refreshed first when it has expired, and retried once with a
/// fresh token after a 401. Errors come back as `APIError` with the site's own sentence.
final class APIClient: Sendable {
    static let shared = APIClient()

    let base: URL
    private let supabase: SupabaseService
    private let session: URLSession

    init(base: URL = AppConfig.apiBase, supabase: SupabaseService = .shared, session: URLSession? = nil) {
        self.base = base
        self.supabase = supabase
        if let session {
            self.session = session
        } else {
            let configuration = URLSessionConfiguration.default
            configuration.timeoutIntervalForRequest = 20
            configuration.timeoutIntervalForResource = 60
            configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
            configuration.waitsForConnectivity = false
            self.session = URLSession(configuration: configuration)
        }
    }

    // MARK: Public routes

    /// `GET /api/app/reference`
    func reference() async throws -> Reference {
        try await send("GET", "/api/app/reference", auth: .anonymous)
    }

    /// `GET /api/app/resources`: learnfrc.com/resources as data. Public and cached by the site.
    func resourcesPage() async throws -> ResourcesPage {
        try await send("GET", "/api/app/resources", auth: .anonymous)
    }

    /// `GET /api/app/start-plan?goal=`: the five lessons for one start goal. Signed in, the
    /// session goes along so the account's finished lessons come back ticked (`done`), like
    /// on the site; signed out it's the plan a new visitor gets. An unknown goal comes back as
    /// the default goal (`new`).
    func startPlan(goal: String, signedIn: Bool) async throws -> StartPlan {
        try await send("GET", "/api/app/start-plan", query: ["goal": goal], auth: signedIn ? .bearerIfSignedIn : .anonymous)
    }

    /// `GET /api/app/classes`: the live classes list (Live now, Upcoming). Signed in, the session
    /// goes along, so rows carry the teacher's username and the account's seat, and classes by
    /// anyone blocked either way are left off; signed out it's the public list with no handles.
    /// `visible` is false until classes open on the site.
    func classes(signedIn: Bool) async throws -> ClassesFeed {
        try await send("GET", "/api/app/classes", auth: signedIn ? .bearerIfSignedIn : .anonymous)
    }

    /// `GET /api/app/leaderboard?board=`
    func leaderboard(_ board: LeaderboardBoard) async throws -> LeaderboardPayload {
        try await send("GET", "/api/app/leaderboard", query: ["board": board.rawValue], auth: .anonymous)
    }

    /// `GET /api/app/u/{username}`. nil when there's no such person.
    func publicProfile(username: String) async throws -> PublicProfile? {
        let name = username.trimmingCharacters(in: .whitespaces).lowercased()
        guard !name.isEmpty, let encoded = name.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) else { return nil }
        do {
            return try await send("GET", "/api/app/u/\(encoded)", auth: .anonymous, notFoundIsNil: true)
        } catch let error as NotFound {
            _ = error
            return nil
        }
    }

    // MARK: Auth routes

    /// `POST /api/app/auth/sign-in` (username or email + password). Install the result with `setSession`.
    func signIn(identifier: String, password: String) async throws -> SessionTokens {
        struct Body: Encodable { let identifier: String; let password: String }
        return try await send("POST", "/api/app/auth/sign-in", body: Body(identifier: identifier, password: password), auth: .anonymous)
    }

    /// `POST /api/app/auth/sign-up`
    func signUp(_ request: SignUpRequest) async throws -> SignUpOutcome {
        struct Response: Decodable {
            let status: String?
        }
        let response: Response = try await send("POST", "/api/app/auth/sign-up", body: request, auth: .anonymous)
        switch response.status {
        case "exists": return .exists
        default: return .confirmEmail
        }
    }

    /// `POST /api/app/auth/oauth-complete`, with the session Continue with Google or Sign in
    /// with Apple just made. Runs the site's own post-sign-in work for an OAuth account (what
    /// its sign-in callback does): a brand-new account gets its signup attribution and any
    /// pending referral reward. Idempotent. `platform` is `AppConfig.platformID`, recorded as
    /// the source of a new account. Apple only: `fullName` is the name in Apple's credential
    /// (first sign-in only) and `appleAuthorizationCode` its one-time code, which the site
    /// trades for the token it revokes when the account is deleted. Returns `isNewAccount`.
    func completeOAuthSignIn(
        ref: String?, via: String?, platform: String?,
        fullName: String? = nil, appleAuthorizationCode: String? = nil
    ) async throws -> Bool {
        struct Body: Encodable {
            let ref: String?
            let via: String?
            let platform: String?
            let fullName: String?
            let appleAuthorizationCode: String?
        }
        struct Response: Decodable {
            let isNewAccount: Bool
            init(from decoder: any Decoder) throws {
                let c = try decoder.container(keyedBy: AnyCodingKey.self)
                isNewAccount = (try? c.decodeIfPresent(Bool.self, forKey: AnyCodingKey("isNewAccount"))) ?? false
            }
        }
        let response: Response = try await send(
            "POST", "/api/app/auth/oauth-complete",
            body: Body(ref: ref, via: via, platform: platform, fullName: fullName, appleAuthorizationCode: appleAuthorizationCode)
        )
        return response.isNewAccount
    }

    // MARK: Signed-in routes

    /// `GET /api/app/me`
    func me() async throws -> Me {
        try await send("GET", "/api/app/me")
    }

    /// `GET /api/app/me/progress`
    func progress() async throws -> ProgressSnapshot {
        try await send("GET", "/api/app/me/progress")
    }

    /// `POST /api/app/progress/complete`. The app sends `answers: []` for a lesson with no quiz
    /// ("Mark complete"); a quiz is passed through `checkQuiz` instead. Queued completions from
    /// app versions that graded on the phone still carry their answers, and the server grades
    /// those (and can answer 429 while the wait after a miss runs).
    func complete(lessonID: UUID, answers: [Int]) async throws -> CompletionResult {
        struct Body: Encodable { let lessonId: String; let answers: [Int] }
        var result: CompletionResult = try await send(
            "POST", "/api/app/progress/complete",
            body: Body(lessonId: lessonID.uuidString.lowercased(), answers: answers)
        )
        result.delivery = .server
        return result
    }

    /// `DELETE /api/app/progress/complete?lessonId=`
    func uncomplete(lessonID: UUID) async throws -> UncompleteResult {
        try await send("DELETE", "/api/app/progress/complete", query: ["lessonId": lessonID.uuidString.lowercased()])
    }

    // MARK: Quiz check (signed in or not)

    /// `POST /api/app/quiz/check { lessonId, answers, visitorId? }`: "Check my answers".
    ///
    /// The server grades against the lesson's quiz (the right answers never come to the app),
    /// logs the check, and on a pass completes the lesson in the same call. `answers` are
    /// ORIGINAL option indexes, one per question in order, however the options were shuffled
    /// on screen. `visitorID` nil sends the session's token (signed in); otherwise the request
    /// goes without one, as this device's visitor. A 429 comes back as `.wait` with the
    /// server's sentence and seconds (the body's `retryAfter`, else the `Retry-After` header);
    /// every other failure is thrown as `APIError` with the site's sentence.
    func checkQuiz(lessonID: UUID, answers: [Int], visitorID: String?) async throws -> QuizCheckReply {
        struct Body: Encodable { let lessonId: String; let answers: [Int]; let visitorId: String? }
        let path = "/api/app/quiz/check"
        let (data, response, authenticated) = try await exchange(
            "POST", path,
            body: Body(lessonId: lessonID.uuidString.lowercased(), answers: answers, visitorId: visitorID),
            auth: visitorID == nil ? .bearer : .anonymous
        )

        if response.statusCode == 429 {
            let body = try? JSONCoding.decoder().decode(QuizCheckBody.self, from: data)
            let seconds = body?.retryAfter
                ?? APIError.retryAfter(from: response).map { Int($0.rounded(.up)) }
                ?? 60
            let sentence = body?.error ?? ""
            let message = sentence.isEmpty ? APIError.rateLimited(retryAfter: TimeInterval(seconds)).message : sentence
            // Since 2026-12-15 a graded miss with the count hidden (the third in a row on) comes
            // as a 429 so app 1.2 shows it as a wait. It's still a miss: no ring, new shuffle.
            // `message` is the plain miss sentence; `error` is worded for 1.2, which shows it
            // next to the earlier ring.
            if let body, body.result == "missed", body.countHidden {
                return .missed(
                    correct: nil,
                    total: body.total ?? answers.count,
                    message: body.message.isEmpty ? "Not quite yet. Look back over the lesson and try again." : body.message,
                    retryAfter: max(1, seconds)
                )
            }
            return .wait(message: message, retryAfter: max(1, seconds))
        }
        guard (200..<300).contains(response.statusCode) else {
            throw failure("POST", path, data: data, response: response, authenticated: authenticated)
        }

        let body: QuizCheckBody
        do {
            body = try JSONCoding.decode(QuizCheckBody.self, from: data, context: "POST \(path)")
        } catch {
            throw APIError.server
        }
        switch body.result {
        case "passed":
            var completion = body.completion
            completion?.delivery = .server
            return .passed(completion: completion, explanations: body.explanations)
        case "missed":
            let correct = body.correct ?? 0
            let total = body.total ?? answers.count
            return .missed(
                correct: correct,
                total: total,
                message: body.message.isEmpty ? "\(correct) of \(total) right. Look back over the lesson and try again." : body.message,
                retryAfter: max(0, body.retryAfter ?? 10)
            )
        default:
            throw APIError.server
        }
    }

    /// Every shape `POST /api/app/quiz/check` answers with: a pass, a miss, or a 429.
    private struct QuizCheckBody: Decodable {
        let result: String
        let correct: Int?
        let total: Int?
        let explanations: [String]
        let retryAfter: Int?
        let message: String
        /// True on a 429 miss whose count the server hid.
        let countHidden: Bool
        /// The 429's sentence.
        let error: String
        /// Signed in, a pass also carries the completion fields of `/api/app/progress/complete`.
        let completion: CompletionResult?

        init(from decoder: any Decoder) throws {
            let c = try decoder.container(keyedBy: AnyCodingKey.self)
            result = c.flexibleString(forKey: AnyCodingKey("result")) ?? ""
            correct = c.flexibleInt(forKey: AnyCodingKey("correct"))
            total = c.flexibleInt(forKey: AnyCodingKey("total"))
            // Kept one per question, in order: a null becomes "" rather than shifting the rest.
            explanations = ((try? c.decodeIfPresent([String?].self, forKey: AnyCodingKey("explanations"))) ?? nil)?
                .map { $0 ?? "" } ?? []
            retryAfter = c.flexibleInt(forKey: AnyCodingKey("retryAfter"))
            message = c.flexibleString(forKey: AnyCodingKey("message")) ?? ""
            countHidden = ((try? c.decodeIfPresent(Bool.self, forKey: AnyCodingKey("countHidden"))) ?? nil) ?? false
            error = c.flexibleString(forKey: AnyCodingKey("error"))?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            completion = c.contains(AnyCodingKey("xp")) ? try? CompletionResult(from: decoder) : nil
        }
    }

    /// `PATCH /api/app/profile`
    func updateProfile(_ update: ProfileUpdate) async throws -> Profile {
        try await send("PATCH", "/api/app/profile", body: update)
    }

    /// `POST /api/app/profile/setup`
    func setupProfile(username: String?, teamNumber: Int?) async throws -> Profile {
        struct Body: Encodable { let username: String?; let teamNumber: Int? }
        return try await send("POST", "/api/app/profile/setup", body: Body(username: username, teamNumber: teamNumber))
    }

    /// `POST /api/app/email-opt-in`
    func setEmailOptIn(_ optIn: Bool) async throws -> EmailOptInResult {
        struct Body: Encodable { let optIn: Bool }
        return try await send("POST", "/api/app/email-opt-in", body: Body(optIn: optIn))
    }

    /// `GET /api/app/team`. nil when I have no team number.
    func team() async throws -> Team? {
        let payload: TeamPayload = try await send("GET", "/api/app/team")
        return payload.team
    }

    /// `POST /api/app/migrate-guest`. Returns how many lessons moved into the account.
    func migrateGuest(visitorID: String) async throws -> Int {
        struct Body: Encodable { let visitorId: String }
        struct Response: Decodable {
            let migrated: Int
            init(from decoder: any Decoder) throws {
                let c = try decoder.container(keyedBy: AnyCodingKey.self)
                migrated = c.flexibleInt(forKey: AnyCodingKey("migrated")) ?? 0
            }
        }
        let response: Response = try await send("POST", "/api/app/migrate-guest", body: Body(visitorId: visitorID))
        return response.migrated
    }

    /// `DELETE /api/app/account`
    func deleteAccount() async throws {
        let _: OKResponse = try await send("DELETE", "/api/app/account")
    }

    // MARK: Report and block

    /// `GET /api/app/reports`: the reasons a report can give, in the site's order. Public.
    func reportReasons() async throws -> ReportReasonsPayload {
        try await send("GET", "/api/app/reports", auth: .anonymous)
    }

    /// `POST /api/app/reports`. The site's thank-you sentence comes back in `message`.
    func report(_ request: ReportRequest) async throws -> ReportFiled {
        try await send("POST", "/api/app/reports", body: request)
    }

    /// `GET /api/app/blocks`: everyone this account has blocked, newest first.
    func blocks() async throws -> [BlockedAccount] {
        let payload: BlockedAccountsPayload = try await send("GET", "/api/app/blocks")
        return payload.blocks
    }

    /// `POST /api/app/blocks`. Blocking someone already blocked succeeds too.
    func block(username: String) async throws -> BlockedAccount? {
        struct Body: Encodable { let username: String }
        let filed: BlockFiled = try await send("POST", "/api/app/blocks", body: Body(username: username))
        return filed.block
    }

    /// `DELETE /api/app/blocks/{username}`. Idempotent.
    func unblock(username: String) async throws {
        let name = username.trimmingCharacters(in: .whitespaces).lowercased()
        guard !name.isEmpty, let encoded = name.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) else { return }
        let _: OKResponse = try await send("DELETE", "/api/app/blocks/\(encoded)")
    }

    // MARK: Guest progress (the site's existing anonymous route)

    /// `POST /api/guest-progress` with `complete: true`. The app sends no answers (a lesson
    /// with no quiz); a guest passes a quiz through `checkQuiz`, which writes the verified row
    /// itself. Queued completions from app versions that graded on the phone still carry their
    /// answers, and the server grades those.
    func guestComplete(visitorID: String, lessonID: UUID, answers: [Int]?) async throws {
        struct Body: Encodable { let visitorId: String; let lessonId: String; let complete: Bool; let answers: [Int]? }
        let _: OKResponse = try await send(
            "POST", "/api/guest-progress",
            body: Body(visitorId: visitorID, lessonId: lessonID.uuidString.lowercased(), complete: true, answers: answers),
            auth: .anonymous
        )
    }

    /// `POST /api/guest-progress` with `complete: false`.
    func guestUncomplete(visitorID: String, lessonID: UUID) async throws {
        struct Body: Encodable { let visitorId: String; let lessonId: String; let complete: Bool }
        let _: OKResponse = try await send(
            "POST", "/api/guest-progress",
            body: Body(visitorId: visitorID, lessonId: lessonID.uuidString.lowercased(), complete: false),
            auth: .anonymous
        )
    }

    /// `GET /api/guest-progress?visitorId=`: the lessons the server holds for this visitor.
    func guestLessons(visitorID: String) async throws -> [UUID] {
        struct Response: Decodable {
            let lessonIds: [String]
            init(from decoder: any Decoder) throws {
                let c = try decoder.container(keyedBy: AnyCodingKey.self)
                lessonIds = c.stringArray(forKey: AnyCodingKey("lessonIds"))
            }
        }
        let response: Response = try await send("GET", "/api/guest-progress", query: ["visitorId": visitorID], auth: .anonymous)
        return response.lessonIds.compactMap(UUID.init(uuidString:))
    }

    // MARK: Transport

    private struct OKResponse: Decodable {
        init(from decoder: any Decoder) throws {}
    }

    private struct NotFound: Error {}

    private struct Empty: Encodable {}

    /// Whether a request carries the session's access token.
    private enum Auth {
        /// Never (public routes, sign-in and sign-up).
        case anonymous
        /// Always. Signed out, the request isn't sent and `.unauthorized` is thrown.
        case bearer
        /// When there's a session; signed out, the request goes without one. A 401 is retried
        /// once with a refreshed token, and as a visitor when no fresh token can be had.
        case bearerIfSignedIn
    }

    private func send<Response: Decodable>(
        _ method: String,
        _ path: String,
        query: [String: String] = [:],
        auth: Auth = .bearer,
        notFoundIsNil: Bool = false
    ) async throws -> Response {
        try await send(method, path, query: query, body: Optional<Empty>.none, auth: auth, notFoundIsNil: notFoundIsNil)
    }

    private func send<Body: Encodable, Response: Decodable>(
        _ method: String,
        _ path: String,
        query: [String: String] = [:],
        body: Body?,
        auth: Auth = .bearer,
        notFoundIsNil: Bool = false
    ) async throws -> Response {
        let (data, response, authenticated) = try await exchange(method, path, query: query, body: body, auth: auth)

        guard (200..<300).contains(response.statusCode) else {
            if notFoundIsNil, response.statusCode == 404 { throw NotFound() }
            throw failure(method, path, data: data, response: response, authenticated: authenticated)
        }

        if Response.self == OKResponse.self || data.isEmpty {
            if let empty = try? JSONCoding.decoder().decode(Response.self, from: Data("{}".utf8)) { return empty }
        }
        do {
            return try JSONCoding.decode(Response.self, from: data, context: "\(method) \(path)")
        } catch {
            throw APIError.server
        }
    }

    /// Sends one request, with the session's token as `auth` says, and retries once with a
    /// freshly refreshed token after a 401. Hands back the answer whatever its status, and
    /// whether it went with a token.
    private func exchange<Body: Encodable>(
        _ method: String,
        _ path: String,
        query: [String: String] = [:],
        body: Body?,
        auth: Auth
    ) async throws -> (data: Data, response: HTTPURLResponse, authenticated: Bool) {
        var token: String?
        switch auth {
        case .anonymous: break
        case .bearer: token = try await supabase.validAccessToken()
        case .bearerIfSignedIn:
            if supabase.currentSession != nil { token = try? await supabase.validAccessToken() }
        }

        var (data, response) = try await perform(method, path, query: query, body: body, token: token)
        if token != nil, response.statusCode == 401 {
            // One retry with a freshly refreshed token.
            if case .bearer = auth {
                token = try await supabase.refreshedAccessToken()
            } else {
                token = try? await supabase.refreshedAccessToken()
            }
            (data, response) = try await perform(method, path, query: query, body: body, token: token)
        }
        return (data, response, token != nil)
    }

    /// The site's error for an answer that isn't a 2xx, logged unless it's a sign-out.
    private func failure(_ method: String, _ path: String, data: Data, response: HTTPURLResponse, authenticated: Bool) -> APIError {
        let error = APIError.from(status: response.statusCode, data: data, headers: response, authenticated: authenticated)
        if error != .unauthorized {
            Log.network.error("\(method, privacy: .public) \(path, privacy: .public) -> \(response.statusCode): \(error.message, privacy: .public)")
        }
        return error
    }

    private func perform<Body: Encodable>(
        _ method: String,
        _ path: String,
        query: [String: String],
        body: Body?,
        token: String?
    ) async throws -> (Data, HTTPURLResponse) {
        var components = URLComponents(url: base.appending(path: path), resolvingAgainstBaseURL: false)
        if !query.isEmpty {
            components?.queryItems = query.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) }
        }
        guard let url = components?.url else { throw APIError.server }

        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.setValue("learnfrc-apple/\(AppConfig.appVersion)", forHTTPHeaderField: "X-Client-Info")
        // "iOS app" / "Mac app": lets the sign-up route record the source without guessing.
        request.setValue(AppConfig.platformSource, forHTTPHeaderField: "X-LearnFRC-Client")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONCoding.encoder().encode(body)
        }

        do {
            let (data, response) = try await session.data(for: request)
            guard let http = response as? HTTPURLResponse else { throw APIError.server }
            return (data, http)
        } catch let error as APIError {
            throw error
        } catch {
            throw APIError.from(error)
        }
    }
}
