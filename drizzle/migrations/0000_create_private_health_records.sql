CREATE TABLE public.health_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  measurement_type text NOT NULL DEFAULT 'blood_glucose' CHECK (measurement_type = 'blood_glucose'),
  value numeric NOT NULL,
  unit text NOT NULL CHECK (unit IN ('mg/dL', 'mmol/L')),
  meal_context text NOT NULL CHECK (meal_context IN ('fasting', 'post-meal')),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.health_records TO authenticated;
GRANT ALL ON public.health_records TO service_role;
ALTER TABLE public.health_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own health records"
  ON public.health_records FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users can create their own health records"
  ON public.health_records FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX health_records_user_recorded_at_idx
  ON public.health_records (user_id, recorded_at DESC);