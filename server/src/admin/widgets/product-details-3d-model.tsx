import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { DetailWidgetProps } from "@medusajs/framework/types"
import type { HttpTypes } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Text } from "@medusajs/ui"
import { useMutation } from "@tanstack/react-query"
import type { ChangeEventHandler } from "react"
import React, { useEffect, useState } from "react"

import { sdk } from "../lib/sdk"

const MODEL_URL_KEY = "handles_model_url"
const MODEL_FILE_ID_KEY = "handles_model_file_id"
const MODEL_FILENAME_KEY = "handles_model_filename"
const MODEL_MIME_KEY = "handles_model_mime"

const ACCEPTED_EXTENSIONS = new Set([".glb", ".gltf"])

const ProductHandles3DWidget = ({
  data: product,
}: DetailWidgetProps<HttpTypes.AdminProduct>) => {
  const [error, setError] = useState<string | null>(null)
  const propUrl = readString(product.metadata?.[MODEL_URL_KEY])
  const propFilename = readString(product.metadata?.[MODEL_FILENAME_KEY])

  const [savedUrl, setSavedUrl] = useState(propUrl)
  const [savedFilename, setSavedFilename] = useState(propFilename)

  useEffect(() => {
    setSavedUrl(propUrl)
    setSavedFilename(propFilename)
  }, [product.id, propUrl, propFilename])

  const { mutateAsync: saveModel, isPending } = useMutation({
    mutationFn: async (file: File) => {
      setError(null)

      validateModelFile(file)

      const uploaded = await sdk.admin.upload.create({
        files: [file],
      })

      const first = uploaded.files?.[0]

      if (!first?.url) {
        throw new Error("Upload succeeded but no URL was returned.")
      }

      const nextMetadata = {
        ...(sanitizeMetadata(product.metadata) ?? {}),
        [MODEL_URL_KEY]: first.url,
        [MODEL_FILE_ID_KEY]: first.id ?? "",
        [MODEL_FILENAME_KEY]: file.name,
        [MODEL_MIME_KEY]: file.type || guessMimeFromName(file.name),
      }

      const { product: updated } = await sdk.admin.product.update(product.id, {
        metadata: nextMetadata,
      })

      const url =
        readString(updated?.metadata?.[MODEL_URL_KEY]) || first.url
      const name =
        readString(updated?.metadata?.[MODEL_FILENAME_KEY]) || file.name

      return { url, filename: name }
    },
    onSuccess: ({ url, filename }) => {
      setSavedUrl(url)
      setSavedFilename(filename)
    },
  })

  const { mutateAsync: clearModel, isPending: isClearing } = useMutation({
    mutationFn: async () => {
      setError(null)

      const base = sanitizeMetadata(product.metadata) ?? {}

      await sdk.admin.product.update(product.id, {
        metadata: {
          ...base,
          [MODEL_URL_KEY]: "",
          [MODEL_FILE_ID_KEY]: "",
          [MODEL_FILENAME_KEY]: "",
          [MODEL_MIME_KEY]: "",
        },
      })
    },
    onSuccess: () => {
      setSavedUrl("")
      setSavedFilename("")
    },
  })

  const handlePick: ChangeEventHandler<HTMLInputElement> = async (e) => {
    const file = e.target.files?.[0]

    if (!file) {
      return
    }

    try {
      await saveModel(file)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.")
    }
    e.target.value = ""
  }

  const handleClear = async () => {
    try {
      await clearModel()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear metadata.")
    }
  }

  const displayUrl = savedUrl || propUrl
  const displayFilename = savedFilename || propFilename

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h2">Site 3D model</Heading>
          <Text className="text-ui-fg-subtle mt-2">
            Upload a GLB or GLTF for the storefront viewer. Stored on product metadata as{" "}
            <code>{MODEL_URL_KEY}</code>.
          </Text>
          <Text className="text-ui-fg-subtle mt-2">
            After you pick a file, the name field clears (browser behavior), but the model is saved if upload succeeds — see the URL below.
          </Text>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-6 py-4">
        {displayUrl ? (
          <div className="flex flex-col gap-2">
            <Text>
              Current model URL:{" "}
              <a className="text-ui-fg-interactive" href={displayUrl}>
                Open
              </a>
            </Text>
            {displayFilename ? (
              <Text className="text-ui-fg-subtle">
                File: <code>{displayFilename}</code>
              </Text>
            ) : null}
          </div>
        ) : (
          <Text className="text-ui-fg-subtle">No 3D model uploaded yet.</Text>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-3">
            <Input
              type="file"
              accept=".glb,.gltf,model/gltf-binary,model/glt+json"
              onChange={handlePick}
              disabled={isPending}
            />
          </label>

          <Button
            type="button"
            variant="danger"
            disabled={isClearing || isPending || !displayUrl}
            onClick={handleClear}
          >
            Remove
          </Button>
        </div>

        {isPending ? <Text>Uploading…</Text> : null}
        {isClearing ? <Text>Clearing…</Text> : null}

        {error ? <Text className="text-ui-fg-danger">{error}</Text> : null}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.before",
})

export default ProductHandles3DWidget

function readString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : ""
}

function sanitizeMetadata(metadata?: HttpTypes.AdminProduct["metadata"] | null) {
  if (!metadata || typeof metadata !== "object") {
    return {}
  }

  return { ...(metadata as Record<string, unknown>) }
}

function guessMimeFromName(name: string) {
  const lower = name.toLowerCase()

  if (lower.endsWith(".glb")) return "model/gltf-binary"
  if (lower.endsWith(".gltf")) return "model/glt+json"

  return ""
}

function validateModelFile(file: File) {
  const lower = file.name.toLowerCase()
  const ext = lower.includes(".") ? `.${lower.split(".").pop()}` : ""

  if (ext && !ACCEPTED_EXTENSIONS.has(ext)) {
    throw new Error("Only GLB or GLTF files are allowed.")
  }
}
