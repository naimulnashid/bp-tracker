-- Accepting an invitation may change only its status and who accepted it.
--
-- The update policy checks the caller's own email and user ID but cannot compare
-- the row with its old values, so an invited account could also have rewritten
-- `patient_id` while accepting and gained read access to another patient.
-- Column privileges close that: the patient and the invited address of a grant
-- are fixed once it is created.

revoke update on bp_tracker.caregiver_grants from authenticated;

grant update (status, caregiver_user_id, accepted_at)
  on bp_tracker.caregiver_grants
  to authenticated;
