import cities from "./cities.json" with { type: "json" };
import { fold, clean, fail } from "./security.mjs";
export function verifyCity(value, uf = "") {
  const text = clean(value, 120, true),
    m = text.match(/^(.+?)\s*(?:\/| - )\s*([a-z]{2})$/i),
    name = m ? m[1] : text,
    state = (uf || m?.[2] || "").toUpperCase();
  let list = cities.municipalities.filter((v) =>
    [v.name, v.previous_name]
      .filter(Boolean)
      .some((n) => fold(n) === fold(name)),
  );
  if (state) list = list.filter((v) => v.uf === state);
  if (list.length !== 1)
    fail(
      list.length
        ? "Informe também a UF da cidade, por exemplo: São Paulo / SP."
        : "Cidade não encontrada na base oficial do IBGE. Confira o nome completo e a UF.",
    );
  const r = list[0];
  return {
    valid: true,
    city:
      r.name +
      (cities.municipalities.filter((v) => fold(v.name) === fold(r.name))
        .length > 1
        ? " / " + r.uf
        : ""),
    name: r.name,
    uf: r.uf,
    id: r.id,
    verified_by: "IBGE",
  };
}
export function locationHandlers(add) {
  add("city_verify", "", false, (s, c, d) => verifyCity(d.city, d.uf));
  add("district_verify", "", false, (s, c, d) => {
    const city = verifyCity(d.city, d.uf),
      district = clean(d.district, 120, true),
      alias = s
        .all("location_aliases")
        .find(
          (v) =>
            v.kind === "district" &&
            fold(v.city) === fold(city.city) &&
            fold(v.alias) === fold(district),
        );
    return {
      valid: true,
      city: city.city,
      district: alias?.canonical || district,
      verified_by: alias ? "cadastro" : "pending",
      pending_review: !alias,
    };
  });
  add("location_suggest", "", false, (s, c, d) => {
    const q = fold(clean(d.q, 120));
    if (q.length < 3) return { suggestions: [] };
    return {
      suggestions:
        d.kind === "city"
          ? cities.municipalities
              .filter((v) => fold(v.name).startsWith(q))
              .slice(0, 15)
              .map((v) => ({
                value: v.name,
                label: v.name + " / " + v.uf,
                uf: v.uf,
              }))
          : s
              .all("location_aliases")
              .filter(
                (v) =>
                  v.kind === "district" &&
                  fold(v.city) === fold(d.city) &&
                  fold(v.canonical).startsWith(q),
              )
              .slice(0, 15)
              .map((v) => ({ value: v.canonical, label: v.canonical })),
    };
  });
  add("locations_catalog", "", false, (s) => ({
    ready: true,
    cities: [
      ...new Set(
        s
          .all("contacts")
          .map((v) => v.city)
          .filter(Boolean),
      ),
    ],
    districts: [],
    states: [...new Set(cities.municipalities.map((v) => v.uf))],
    source: cities.source,
  }));
  add("cep_lookup", "", false, async (s, c, d) => {
    const cep = clean(d.cep, 12).replace(/\D/g, "");
    if (cep.length !== 8) fail("CEP inválido.");
    let v;
    try {
      const r = await fetch("https://viacep.com.br/ws/" + cep + "/json/", {
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) throw Error();
      v = await r.json();
    } catch {
      fail(
        "A consulta de CEP está indisponível. Preencha o endereço manualmente.",
        503,
      );
    }
    if (v.erro) fail("CEP não encontrado.");
    const city = verifyCity(v.localidade, v.uf);
    return {
      street: v.logradouro || "",
      number: "",
      district: v.bairro || "",
      city: city.city,
      state: city.uf,
      district_proof: "",
    };
  });
  add("locations_variants", "admin", false, (s, c, d) => ({
    rows: s.all("location_aliases"),
    ready: true,
  }));
  add("districts_pending", "admin", false, (s) => ({
    rows: s.all("district_pending").filter((v) => !v.reviewed),
  }));
  add("locations_alias_save district_approve", "admin", true, (s, c, d) => {
    const city = verifyCity(d.city, d.uf),
      kind = d.kind === "city" ? "city" : "district",
      canonical = clean(d.canonical || d.district, 120, true),
      alias = clean(d.alias || d.district, 120, true);
    s.add("location_aliases", { kind, city: city.city, canonical, alias });
    return { message: "Nome padronizado." };
  });
}
