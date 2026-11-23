import { useState } from "react";
import { Link } from "react-router-dom";
import MainLayout from "@/layouts/MainLayout";
import {
  Frame,
  ErrorBox,
  Pager,
  money,
  useCommerceCopy,
  useRemote,
} from "@/components/ecommerce/shared";
export default function Storefront() {
  const { t } = useCommerceCopy(),
    [page, setPage] = useState(1),
    { data, error } = useRemote(`/products?page=${page}`);
  return (
    <MainLayout>
      <Frame title={t("storefront")}>
        <ErrorBox error={error} />
        <div className="ec-grid">
          {data?.products.map((p) => (
            <article key={p._id} className="ec-panel">
              {p.gallery?.[0] && (
                <img
                  className="ec-product-image"
                  src={p.gallery[0]}
                  alt={p.name}
                  loading="lazy"
                />
              )}
              <h2>{p.name}</h2>
              <p>{money(p.prices.productPrice)}</p>
              <Link
                className="ec-link"
                to={`/products/landing_product/${p.serialNumber}?source=storefront`}
              >
                {t("place")}
              </Link>
            </article>
          ))}
        </div>
        {data?.count === 0 && <p>{t("empty")}</p>}
        <Pager page={page} count={data?.count || 0} onChange={setPage} />
      </Frame>
    </MainLayout>
  );
}
