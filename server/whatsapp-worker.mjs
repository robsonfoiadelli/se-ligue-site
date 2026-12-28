// Processa a fila de WhatsApp uma vez e sai (alternativa/complemento ao
// envio automático do servidor, para cron da hospedagem):
//   npm run whatsapp:run
// Sem WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID no ambiente, não
// envia nada e só avisa que está pausado.
import { createStore } from "./store.mjs";
import { processWhatsappQueue } from "./whatsapp-cloud.mjs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const store = await createStore();
  try {
    const result = await processWhatsappQueue(store);
    console.log(result.message);
  } finally {
    await store.close();
  }
}
