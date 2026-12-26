import { verifyCity } from "./locations.mjs";
import { fold } from "./security.mjs";
import { fail } from "./security.mjs";
export function validCPF(value) {
  const d = String(value || "").replace(/\D/g, "");
  if (!/^\d{11}$/.test(d) || /^(\d)\1{10}$/.test(d)) return false;
  return [9, 10].every((n) => {
    const sum = [...d.slice(0, n)].reduce(
        (s, x, i) => s + Number(x) * (n + 1 - i),
        0,
      ),
      digit = (sum * 10) % 11;
    return (digit === 10 ? 0 : digit) === Number(d[n]);
  });
}
export function validatePublicSubmission(action, data, s) {
  if (
    ![
      "register",
      "authorize",
      "contract",
      "guest_public",
      "fejef_submit",
    ].includes(action)
  )
    return;
  if (data.city) {
    const city = verifyCity(data.city, data.city_state || data.state);
    data.city = city.city;
    data.city_state = city.uf;
    data.state = city.uf;
    const alias = s
      ?.all("location_aliases")
      .find(
        (v) =>
          v.kind === "district" &&
          fold(v.city) === fold(city.city) &&
          fold(v.alias) === fold(data.district),
      );
    if (alias) data.district = alias.canonical;
  }
  for (const [key, value] of Object.entries(data)) {
    if (
      value &&
      /^(phone|whatsapp|guardian_whatsapp|whatsapp-\d+)$/.test(key)
    ) {
      let d = String(value).replace(/\D/g, "");
      if (d.length === 13 && d.startsWith("55")) d = d.slice(2);
      if (
        !/^(?:1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])9[0-9]{8}$/.test(
          d,
        )
      )
        fail("Digite DDD + número, ex.: (11) 99999-0000");
    }
    if (key === "cpf" && value && !validCPF(value))
      fail("Confira os 11 números do CPF.");
  }
}
