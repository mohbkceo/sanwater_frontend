import { useState } from "react";
import { useParams } from "react-router-dom";
import OrderForm from "@/components/ecommerce/OrderForm";
import {
  ErrorBox,
  Frame,
  money,
  useCommerceCopy,
  useRemote,
} from "@/components/ecommerce/shared";
export default function LandingProduct() {
  const { serialNumber } = useParams(),
    { t, lang, setLang } = useCommerceCopy();
  const {
    data: product,
    loading,
    error,
  } = useRemote(`/products/${encodeURIComponent(serialNumber)}`);
  const [selected, setSelected] = useState("");
  if (loading)
    return (
      <Frame title={t("loading")}>
        <ErrorBox error={error} />
      </Frame>
    );
  if (!product)
    return (
      <Frame title={t("unavailable")}>
        <ErrorBox error={error} />
      </Frame>
    );
  return (
    <Frame
      title={product.name}
      actions={
        <select
          aria-label={t("language")}
          value={lang}
          onChange={(e) => setLang(e.target.value)}
        >
          <option value="fr">Français</option>
          <option value="ar">العربية</option>
        </select>
      }
    >
      <div className="ec-layout">
        <div>
          {product.gallery?.length > 0 && (
            <img
              className="ec-product-image"
              src={selected || product.gallery[0]}
              alt={product.name}
            />
          )}
          <div className="ec-images">
            {product.gallery?.map((url) => (
              <button
                key={url}
                onClick={() => setSelected(url)}
                aria-label={t("images")}
              >
                <img src={url} alt="" />
              </button>
            ))}
          </div>
          <p className="ec-section">{product.description}</p>
          <p>
            {t("basePrice")}: {money(product.prices.productPrice)}
          </p>
          <p className="ec-muted">{t("confirmationHelp")}</p>
        </div>
        <OrderForm key={product._id} product={product} />
      </div>
    </Frame>
  );
}
