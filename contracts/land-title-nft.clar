;; LandTitleNFT Contract
;; Clarity v2
;; Manages tokenized land titles as NFTs for indigenous communities

(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-TITLE u101)
(define-constant ERR-ALREADY-VERIFIED u102)
(define-constant ERR-NOT-VERIFIED u103)
(define-constant ERR-TRANSFER-RESTRICTED u104)
(define-constant ERR-INVALID-METADATA u105)
(define-constant ERR-ZERO-ADDRESS u106)
(define-constant ERR-TITLE-EXISTS u107)

;; Contract state
(define-data-var admin principal tx-sender)
(define-data-var verifier principal tx-sender)
(define-data-var paused bool false)
(define-data-var last-title-id uint u0)

;; Data maps
(define-map land-titles uint { owner: principal, metadata: (string-utf8 256), verified: bool, geolocation: (string-ascii 64) })
(define-map title-ownership principal (list 100 uint))

;; Private helpers
(define-private (is-admin)
  (is-eq tx-sender (var-get admin)))

(define-private (is-verifier)
  (is-eq tx-sender (var-get verifier)))

(define-private (ensure-not-paused)
  (asserts! (not (var-get paused)) (err ERR-NOT-AUTHORIZED)))

(define-private (is-valid-metadata (metadata (string-utf8 256)))
  (and (> (len metadata) u0) (<= (len metadata) u256)))

(define-private (is-valid-geolocation (geo (string-ascii 64)))
  (and (> (len geo) u0) (<= (len geo) u64)))

;; Admin functions
(define-public (set-admin (new-admin principal))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq new-admin 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (var-set admin new-admin)
    (ok true)))

(define-public (set-verifier (new-verifier principal))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq new-verifier 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (var-set verifier new-verifier)
    (ok true)))

(define-public (set-paused (pause bool))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (var-set paused pause)
    (ok pause)))

;; Mint a new land title NFT
(define-public (mint-land-title (owner principal) (metadata (string-utf8 256)) (geolocation (string-ascii 64)))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq owner 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (asserts! (is-valid-metadata metadata) (err ERR-INVALID-METADATA))
    (asserts! (is-valid-geolocation geolocation) (err ERR-INVALID-METADATA))
    (ensure-not-paused)
    (let ((title-id (+ (var-get last-title-id) u1)))
      (asserts! (is-none (map-get? land-titles title-id)) (err ERR-TITLE-EXISTS))
      (map-set land-titles title-id { owner: owner, metadata: metadata, verified: false, geolocation: geolocation })
      (map-set title-ownership owner
        (unwrap! (as-max-len? (append (default-to (list ) (map-get? title-ownership owner)) title-id) u100) (err ERR-INVALID-TITLE)))
      (var-set last-title-id title-id)
      (ok title-id))))

;; Verify a land title
(define-public (verify-land-title (title-id uint))
  (begin
    (asserts! (is-verifier) (err ERR-NOT-AUTHORIZED))
    (ensure-not-paused)
    (match (map-get? land-titles title-id)
      title
      (begin
        (asserts! (not (get verified title)) (err ERR-ALREADY-VERIFIED))
        (map-set land-titles title-id (merge title { verified: true }))
        (ok true))
      (err ERR-INVALID-TITLE))))

;; Transfer land title (restricted to admin or verified conditions)
(define-public (transfer-land-title (title-id uint) (recipient principal))
  (begin
    (ensure-not-paused)
    (asserts! (not (is-eq recipient 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (match (map-get? land-titles title-id)
      title
      (begin
        (asserts! (get verified title) (err ERR-NOT-VERIFIED))
        (asserts! (or (is-admin) (is-eq (get owner title) tx-sender)) (err ERR-NOT-AUTHORIZED))
        (map-set land-titles title-id (merge title { owner: recipient }))
        (map-set title-ownership (get owner title)
          (filter (lambda (id) (not (is-eq id title-id))) (default-to (list ) (map-get? title-ownership (get owner title)))))
        (map-set title-ownership recipient
          (unwrap! (as-max-len? (append (default-to (list ) (map-get? title-ownership recipient)) title-id) u100) (err ERR-INVALID-TITLE)))
        (ok true))
      (err ERR-INVALID-TITLE))))

;; Read-only functions
(define-read-only (get-title (title-id uint))
  (ok (default-to { owner: 'SP000000000000000000002Q6VF78, metadata: u"", verified: false, geolocation: "" } (map-get? land-titles title-id))))

(define-read-only (get-titles-by-owner (owner principal))
  (ok (default-to (list ) (map-get? title-ownership owner))))

(define-read-only (get-admin)
  (ok (var-get admin)))

(define-read-only (get-verifier)
  (ok (var-get verifier)))

(define-read-only (is-paused)
  (ok (var-get paused)))

(define-read-only (get-last-title-id)
  (ok (var-get last-title-id)))