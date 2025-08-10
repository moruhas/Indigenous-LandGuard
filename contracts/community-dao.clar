;; CommunityDAO Contract
;; Clarity v2
;; Enables community governance through token-weighted voting

(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-PROPOSAL u101)
(define-constant ERR-ALREADY-VOTED u102)
(define-constant ERR-PROPOSAL-EXPIRED u103)
(define-constant ERR-INSUFFICIENT-STAKE u104)
(define-constant ERR-ZERO-ADDRESS u105)
(define-constant ERR-INVALID-QUORUM u106)
(define-constant ERR-PROPOSAL-ACTIVE u107)
(define-constant VOTING-PERIOD u1440) ;; ~1 day in blocks
(define-constant MAX-PROPOSALS u1000)

;; Contract state
(define-data-var admin principal tx-sender)
(define-data-var paused bool false)
(define-data-var last-proposal-id uint u0)
(define-data-var quorum uint u5000) ;; 50% quorum in basis points

;; Data maps
(define-map proposals uint { proposer: principal, description: (string-utf8 256), votes-for: uint, votes-against: uint, end-block: uint, executed: bool })
(define-map votes { proposal-id: uint, voter: principal } bool)
(define-map staked-balances principal uint)
(define-map proposal-ids principal (list 1000 uint))

;; Private helpers
(define-private (is-admin)
  (is-eq tx-sender (var-get admin)))

(define-private (ensure-not-paused)
  (asserts! (not (var-get paused)) (err ERR-NOT-AUTHORIZED)))

(define-private (is-valid-description (description (string-utf8 256)))
  (and (> (len description) u0) (<= (len description) u256)))

(define-private (is-valid-quorum (new-quorum uint))
  (and (> new-quorum u0) (<= new-quorum u10000)))

;; Admin functions
(define-public (set-admin (new-admin principal))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq new-admin 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (var-set admin new-admin)
    (ok true)))

(define-public (set-paused (pause bool))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (var-set paused pause)
    (ok pause)))

(define-public (set-quorum (new-quorum uint))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-valid-quorum new-quorum) (err ERR-INVALID-QUORUM))
    (var-set quorum new-quorum)
    (ok true)))

;; Stake $LANDG tokens
(define-public (join-dao (amount uint))
  (begin
    (ensure-not-paused)
    (asserts! (> amount u0) (err ERR-INSUFFICIENT-STAKE))
    (try! (contract-call? .landguard-token transfer amount tx-sender (as-contract tx-sender) none))
    (map-set staked-balances tx-sender
      (+ amount (default-to u0 (map-get? staked-balances tx-sender))))
    (ok true)))

;; Unstake $LANDG tokens
(define-public (leave-dao (amount uint))
  (begin
    (ensure-not-paused)
    (let ((stake-balance (default-to u0 (map-get? staked-balances tx-sender))))
      (asserts! (>= stake-balance amount) (err ERR-INSUFFICIENT-STAKE))
      (map-set staked-balances tx-sender (- stake-balance amount))
      (try! (as-contract (contract-call? .landguard-token transfer amount tx-sender tx-sender none)))
      (ok true))))

;; Create a proposal
(define-public (create-proposal (description (string-utf8 256)))
  (begin
    (ensure-not-paused)
    (asserts! (> (default-to u0 (map-get? staked-balances tx-sender)) u0) (err ERR-INSUFFICIENT-STAKE))
    (asserts! (is-valid-description description) (err ERR-INVALID-PROPOSAL))
    (let ((proposal-id (+ (var-get last-proposal-id) u1)))
      (asserts! (< proposal-id MAX-PROPOSALS) (err ERR-INVALID-PROPOSAL))
      (map-set proposals proposal-id
        { proposer: tx-sender, description: description, votes-for: u0, votes-against: u0, end-block: (+ block-height VOTING-PERIOD), executed: false })
      (map-set proposal-ids tx-sender
        (unwrap! (as-max-len? (append (default-to (list ) (map-get? proposal-ids tx-sender)) proposal-id) u1000) (err ERR-INVALID-PROPOSAL)))
      (var-set last-proposal-id proposal-id)
      (ok proposal-id))))

;; Vote on a proposal
(define-public (vote (proposal-id uint) (vote-for bool))
  (begin
    (ensure-not-paused)
    (match (map-get? proposals proposal-id)
      proposal
      (begin
        (asserts! (< block-height (get end-block proposal)) (err ERR-PROPOSAL-EXPIRED))
        (asserts! (is-none (map-get? votes { proposal-id: proposal-id, voter: tx-sender })) (err ERR-ALREADY-VOTED))
        (let ((stake (default-to u0 (map-get? staked-balances tx-sender))))
          (asserts! (> stake u0) (err ERR-INSUFFICIENT-STAKE))
          (map-set votes { proposal-id: proposal-id, voter: tx-sender } vote-for)
          (map-set proposals proposal-id
            (merge proposal
              (if vote-for
                { votes-for: (+ (get votes-for proposal) stake) }
                { votes-against: (+ (get votes-against proposal) stake) })))
          (ok true)))
      (err ERR-INVALID-PROPOSAL))))

;; Execute a proposal
(define-public (execute-proposal (proposal-id uint))
  (begin
    (ensure-not-paused)
    (match (map-get? proposals proposal-id)
      proposal
      (begin
        (asserts! (>= block-height (get end-block proposal)) (err ERR-PROPOSAL-ACTIVE))
        (asserts! (not (get executed proposal)) (err ERR-INVALID-PROPOSAL))
        (asserts! (>= (get votes-for proposal) (/ (* (get-total-staked) (var-get quorum)) u10000)) (err ERR-INVALID-PROPOSAL))
        (map-set proposals proposal-id (merge proposal { executed: true }))
        (ok true))
      (err ERR-INVALID-PROPOSAL))))

;; Read-only functions
(define-read-only (get-proposal (proposal-id uint))
  (ok (default-to { proposer: 'SP000000000000000000002Q6VF78, description: u"", votes-for: u0, votes-against: u0, end-block: u0, executed: false } (map-get? proposals proposal-id))))

(define-read-only (get-staked-balance (account principal))
  (ok (default-to u0 (map-get? staked-balances account))))

(define-read-only (get-total-staked)
  (fold + (map get-staked-balance (get-all-members)) u0))

(define-read-only (get-all-members)
  (keys staked-balances))

(define-read-only (get-admin)
  (ok (var-get admin)))

(define-read-only (get-quorum)
  (ok (var-get quorum)))

(define-read-only (is-paused)
  (ok (var-get paused)))

(define-read-only (get-last-proposal-id)
  (ok (var-get last-proposal-id)))