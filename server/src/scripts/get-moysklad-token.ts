import { createInterface } from "node:readline/promises"
import { stdin as input, stdout as output } from "node:process"

const DEFAULT_BASE_URL = "https://api.moysklad.ru/api/remap/1.2"

export default async function getMoySkladToken() {
  const baseUrl = (process.env.MOYSKLAD_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, "")
  const login = process.env.MOYSKLAD_LOGIN || (await ask("MoySklad login/email: "))
  const password = process.env.MOYSKLAD_PASSWORD || (await askHidden("MoySklad password: "))

  if (!login || !password) {
    throw new Error("MoySklad login and password are required.")
  }

  const credentials = Buffer.from(`${login}:${password}`, "utf8").toString("base64")
  const response = await fetch(`${baseUrl}/security/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      Accept: "application/json;charset=utf-8",
    },
  })

  if (!response.ok) {
    const details = await response.text()
    throw new Error(`MoySklad token request failed: ${response.status} ${details}`)
  }

  const payload = (await response.json()) as { access_token?: string }

  if (!payload.access_token) {
    throw new Error("MoySklad response does not contain access_token.")
  }

  console.log("\nAdd this value to server/.env:")
  console.log(`MOYSKLAD_TOKEN=${payload.access_token}`)
}

async function ask(question: string) {
  const rl = createInterface({ input, output })

  try {
    return (await rl.question(question)).trim()
  } finally {
    rl.close()
  }
}

async function askHidden(question: string) {
  output.write(question)

  return new Promise<string>((resolve) => {
    const chunks: string[] = []

    input.setRawMode?.(true)
    input.resume()

    const onData = (chunk: Buffer) => {
      const value = chunk.toString("utf8")

      if (value === "\u0003") {
        output.write("\n")
        process.exit(130)
      }

      if (value === "\r" || value === "\n") {
        input.setRawMode?.(false)
        input.pause()
        input.off("data", onData)
        output.write("\n")
        resolve(chunks.join("").trim())
        return
      }

      if (value === "\u007f") {
        chunks.pop()
        return
      }

      chunks.push(value)
    }

    input.on("data", onData)
  })
}
