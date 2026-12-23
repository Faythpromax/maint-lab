ALTER TABLE inspections ADD COLUMN note text NOT NULL DEFAULT '';

CREATE UNIQUE INDEX assets_code_lower_key ON assets (lower(code));
CREATE UNIQUE INDEX inspections_one_open_per_asset ON inspections (asset_id) WHERE status <> 'approved';

ALTER TABLE inspections ADD CONSTRAINT inspections_revision_check CHECK (revision >= 1);
ALTER TABLE photos ADD CONSTRAINT photos_brightness_check CHECK (brightness BETWEEN 0 AND 255);

CREATE FUNCTION inspection_events_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'inspection_events chỉ được thêm, không sửa hay xóa';
END $$;
CREATE TRIGGER inspection_events_append_only BEFORE UPDATE OR DELETE ON inspection_events
  FOR EACH ROW EXECUTE FUNCTION inspection_events_append_only();
