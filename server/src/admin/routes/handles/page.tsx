import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import React from "react"

import { sdk } from "../../lib/sdk"

const HandlesProductsPage = () => {
  const { data, isLoading, error } = useQuery({
    queryKey: ["seller-handles-products"],
    queryFn: () =>
      sdk.admin.product.list({
        limit: 20,
        fields: "id,title,handle,status,thumbnail,*images,*variants",
      }),
  })

  const products = data?.products ?? []

  return (
    <Container className="p-0">
      <div className="border-ui-border-base border-b px-6 py-5">
        <Heading level="h1">Товары магазина</Heading>
        <Text className="text-ui-fg-subtle mt-1">
          Выберите одну из двух моделей, затем меняйте фото, покрытия, текстуры,
          размеры и цену в русскоязычной карточке.
        </Text>
      </div>

      <div className="p-6">
        {isLoading ? <Text>Загружаем товары…</Text> : null}
        {error ? <Text className="text-ui-fg-error">Не удалось загрузить товары.</Text> : null}
        {!isLoading && !products.length ? (
          <div className="border-ui-border-base rounded-lg border border-dashed p-8 text-center">
            <Heading level="h2">Товаров пока нет</Heading>
            <Text className="text-ui-fg-subtle mt-2">
              Выполните команду <code>npm run seed:handles</code>, чтобы создать две исходные модели.
            </Text>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {products.map((product) => (
            <article key={product.id} className="border-ui-border-base overflow-hidden rounded-lg border">
              <div className="bg-ui-bg-subtle aspect-[16/9]">
                {product.thumbnail ? (
                  <img src={product.thumbnail} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="text-ui-fg-muted flex h-full items-center justify-center">Нет обложки</div>
                )}
              </div>
              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <Heading level="h2">{product.title}</Heading>
                  <Text size="small" className="text-ui-fg-subtle mt-1">
                    {product.variants?.length ?? 0} вариантов · {product.status === "published" ? "опубликован" : "черновик"}
                  </Text>
                </div>
                <Button asChild>
                  <a href={`/app/products/${product.id}`}>Редактировать</a>
                </Button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Товары магазина",
  rank: 1,
})

export default HandlesProductsPage
