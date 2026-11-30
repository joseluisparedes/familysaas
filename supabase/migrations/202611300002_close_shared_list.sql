-- Permitir al comprador cerrar la lista de compra desde el link compartido
CREATE OR REPLACE FUNCTION hogar.close_shared_list_by_token(
  p_token text,
  p_transfer_mode text DEFAULT 'none'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = hogar, public
AS $$
DECLARE
  v_ciclo hogar.ciclos%ROWTYPE;
BEGIN
  SELECT * INTO v_ciclo FROM hogar.ciclos WHERE share_token = p_token LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Lista no encontrada');
  END IF;

  IF v_ciclo.estado = 'cerrado' THEN
    RETURN jsonb_build_object('ok', true, 'already_closed', true);
  END IF;

  PERFORM hogar.close_ciclo(
    v_ciclo.id,
    v_ciclo.hogar_id,
    CASE WHEN p_transfer_mode = 'new' THEN 'new' ELSE 'none' END
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION hogar.close_shared_list_by_token(text, text) TO anon, authenticated;
