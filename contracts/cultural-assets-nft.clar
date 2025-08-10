;; CulturalAssetNFT Contract
;; Clarity v2
;; Manages tokenized cultural artifacts with royalty enforcement

(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-ASSET u101)
(define-constant ERR-ALREADY-VERIFIED u102)
(define-constant ERR-NOT-VERIFIED u103)
(define-constant ERR-INVALID-ROYALTY u104)
(define-constant ERR-INVALID-METADATA u105)
(define-constant ERR-ZERO-ADDRESS u106)
(define-constant ERR-ASSET-EXISTS u107)
(define-constant MAX-ROYALTY u10000) ;; 100% = 10000 basis points

;; Contract state
(define-data-var admin principal tx-sender)
(define-data-var verifier principal tx-sender)
(define-data-var paused bool false)
(define-data-var last-asset-id uint u0)

;; Data maps
(define-map cultural-assets uint { owner: principal, metadata: (string-utf8 256), verified: bool, royalty: uint, community: principal })
(define-map asset-ownership principal (list 100 uint))

;; Private helpers
(define-private (is-admin)
  (is-eq tx-sender (var-get admin)))

(define-private (is-verifier)
  (is-eq tx-sender (var-get verifier)))

(define-private (ensure-not-paused)
  (asserts! (not (var-get paused)) (err ERR-NOT-AUTHORIZED)))

(define-private (is-valid-metadata (metadata (string-utf8 256)))
  (and (> (len metadata) u0) (<= (len metadata) u256)))

(define-private (is-valid-royalty (royalty uint))
  (<= royalty MAX-ROYALTY))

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

;; Mint a new cultural asset NFT
(define-public (mint-cultural-asset (owner principal) (metadata (string-utf8 256)) (royalty uint) (community principal))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq owner 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (asserts! (not (is-eq community 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (asserts! (is-valid-metadata metadata) (err ERR-INVALID-METADATA))
    (asserts! (is-valid-royalty royalty) (err ERR-INVALID-ROYALTY))
    (ensure-not-paused)
    (let ((asset-id (+ (var-get last-asset-id) u1)))
      (asserts! (is-none (map-get? cultural-assets asset-id)) (err ERR-ASSET-EXISTS))
      (map-set cultural-assets asset-id { owner: owner, metadata: metadata, verified: false, royalty: royalty, community: community })
      (map-set asset-ownership owner
        (unwrap! (as-max-len? (append (default-to (list ) (map-get? asset-ownership owner)) asset-id) u100) (err ERR-INVALID-ASSET)))
      (var-set last-asset-id asset-id)
      (ok asset-id))))

;; Verify a cultural asset
(define-public (verify-cultural-asset (asset-id uint))
  (begin
    (asserts! (is-verifier) (err ERR-NOT-AUTHORIZED))
    (ensure-not-paused)
    (match (map-get? cultural-assets asset-id)
      asset
      (begin
        (asserts! (not (get verified asset)) (err ERR-ALREADY-VERIFIED))
        (map-set cultural-assets asset-id (merge asset { verified: true }))
        (ok true))
      (err ERR-INVALID-ASSET))))

;; Transfer with royalty enforcement
(define-public (transfer-with-royalty (asset-id uint) (recipient principal) (royalty-amount uint))
  (begin
    (ensure-not-paused)
    (asserts! (not (is-eq recipient 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS))
    (match (map-get? cultural-assets asset-id)
      asset
      (begin
        (asserts! (get verified asset) (err ERR-NOT-VERIFIED))
        (asserts! (is-eq (get owner asset) tx-sender) (err ERR-NOT-AUTHORIZED))
        (asserts! (>= royalty-amount (get royalty asset)) (err ERR-INVALID-ROYALTY))
        (map-set cultural-assets asset-id (merge asset { owner: recipient }))
        (map-set asset-ownership (get owner asset)
          (filter (lambda (id) (not (is-eq id asset-id))) (default-to (list ) (map-get? asset-ownership (get owner asset)))))
        (map-set asset-ownership recipient
          (unwrap! (as-max-len? (append (default-to (list ) (map-get? asset-ownership recipient)) asset-id) u100) (err ERR-INVALID-ASSET)))
        (ok true))
      (err ERR-INVALID-ASSET))))

;; Read-only functions
(define-read-only (get-asset (asset-id uint))
  (ok (default-to { owner: 'SP000000000000000000002Q6VF78, metadata: u"", verified: false, royalty: u0, community: 'SP000000000000000000002Q6VF78 } (map-get? cultural-assets asset-id))))

(define-read-only (get-assets-by-owner (owner principal))
  (ok (default-to (list ) (map-get? asset-ownership owner))))

(define-read-only (get-admin)
  (ok (var-get admin)))

(define-read-only (get-verifier)
  (ok (var-get verifier)))

(define-read-only (is-paused)
  (ok (var-get paused)))

(define-read-only (get-last-asset-id)
  (ok (var-get last-asset-id)))