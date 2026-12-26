import { createStore } from "./store.mjs";
import { passwordHash, email, clean, yearNow, now } from "./security.mjs";
if (!process.env.SETUP_ADMIN_EMAIL || !process.env.SETUP_ADMIN_PASSWORD) {
  console.log(
    "Para criar seu acesso pelo navegador, abra " +
      (process.env.PUBLIC_URL || "http://localhost:3000") +
      "/setup. Também é possível definir SETUP_ADMIN_EMAIL, SETUP_ADMIN_PASSWORD e SETUP_ADMIN_NAME para usar este comando.",
  );
} else {
  const store = await createStore();
  try {
    await store.transaction((s) => {
      if (s.all("users").length)
        throw Error("Já existe administrador. Nenhum acesso foi alterado.");
      s.add("users", {
        name: clean(process.env.SETUP_ADMIN_NAME || "Administrador", 180, true),
        email: email(process.env.SETUP_ADMIN_EMAIL, true),
        password: passwordHash(process.env.SETUP_ADMIN_PASSWORD),
        active: 1,
        role: "admin",
        created_at: now(),
      });
      s.put("seasons", yearNow(), {
        id: yearNow(),
        year: yearNow(),
        archived: false,
      });
    });
    console.log(
      "Administrador criado. Remova a variável SETUP_ADMIN_PASSWORD da hospedagem após conferir o acesso.",
    );
  } finally {
    await store.close();
  }
}
