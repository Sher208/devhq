ALTER TABLE approval_decisions DROP CONSTRAINT approval_decisions_delivery_state_check;
ALTER TABLE approval_decisions ADD CONSTRAINT approval_decisions_delivery_state_check
  CHECK (delivery_state IN ('not_sent', 'sending', 'delivered', 'uncertain', 'invalidated'));
