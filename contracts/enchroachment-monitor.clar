;; EncroachmentMonitor Contract
;; Clarity v2
;; Tracks and resolves land encroachment alerts

(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-ALERT u101)
(define-constant ERR-INVALID-TITLE u102)
(define-constant ERR-ALERT-EXISTS u103)
(define-constant ERR-ZERO-ADDRESS u104)
(define-constant ERR-INVALID-EVIDENCE u105)
(define-constant ERR-ALREADY-RESOLVED u106)

;; Contract state
(define-data-var admin principal tx-sender)
(define-data-var paused bool false)
(define-data-var last-alert-id uint u0)

;; Data maps
(define-map alerts uint { title-id: uint, reporter: principal, evidence: (string-utf8 256), resolved: bool, resolution-id: (optional uint) })
(define-map alert-ids principal (list 1000 uint))

;; Private helpers
(define-private (is-admin)
  (is-eq tx-sender (var-get admin)))

(define-private (ensure-not-paused)
  (asserts! (not (var-get paused)) (err ERR-NOT-AUTHORIZED)))

(define-private (is-valid-evidence (evidence (string-utf8 256)))
  (and (> (len evidence) u0) (<= (len evidence) u256)))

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

;; Report an encroachment
(define-public (report-encroachment (title-id uint) (evidence (string-utf8 256)))
  (begin
    (ensure-not-paused)
    (asserts! (is-valid-evidence evidence) (err ERR-INVALID-EVIDENCE))
    (match (contract-call? .land-title-nft get-title title-id)
      title
      (begin
        (asserts! (get verified title) (err ERR-INVALID-TITLE))
        (asserts! (is-eq (get owner title) tx-sender) (err ERR-NOT-AUTHORIZED))
        (let ((alert-id (+ (var-get last-alert-id) u1)))
          (asserts! (is-none (map-get? alerts alert-id)) (err ERR-ALERT-EXISTS))
          (map-set alerts alert-id { title-id: title-id, reporter: tx-sender, evidence: evidence, resolved: false, resolution-id: none })
          (map-set alert-ids tx-sender
            (unwrap! (as-max-len? (append (default-to (list ) (map-get? alert-ids tx-sender)) alert-id) u1000) (err ERR-INVALID-ALERT)))
          (var-set last-alert-id alert-id)
          (ok alert-id)))
      (err ERR-INVALID-TITLE))))

;; Resolve an encroachment alert
(define-public (resolve-alert (alert-id uint) (resolution-id uint))
  (begin
    (ensure-not-paused)
    (match (map-get? alerts alert-id)
      alert
      (begin
        (asserts! (not (get resolved alert)) (err ERR-ALREADY-RESOLVED))
        (match (contract-call? .community-dao get-proposal resolution-id)
          proposal
          (begin
            (asserts! (get executed proposal) (err ERR-INVALID-ALERT))
            (map-set alerts alert-id (merge alert { resolved: true, resolution-id: (some resolution-id) }))
            (ok true))
          (err ERR-INVALID-ALERT)))
      (err ERR-INVALID-ALERT))))

;; Read-only functions
(define-read-only (get-alert (alert-id uint))
  (ok (default-to { title-id: u0, reporter: 'SP000000000000000000002Q6VF78, evidence: u"", resolved: false, resolution-id: none } (map-get? alerts alert-id))))

(define-read-only (get-alerts-by-reporter (reporter principal))
  (ok (default-to (list ) (map-get? alert-ids reporter))))

(define-read-only (get-admin)
  (ok (var-get admin)))

(define-read-only (is-paused)
  (ok (var-get paused)))

(define-read-only (get-last-alert-id)
  (ok (var-get last-alert-id)))