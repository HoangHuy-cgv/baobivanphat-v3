import {
  CLOSURES,
  COLOURS,
  FEATURES,
  HANDLE_TYPES,
  PRINT_TYPES,
  PRODUCT_GROUPS,
  POUCH_STYLES,
  SEAL_TYPES,
  SIZE_CLASSES,
  type ProductRow,
} from "../../model/product.ts";
import {
  CLOSURE_LABEL,
  COLOUR_LABEL,
  FEATURE_LABEL,
  HANDLE_TYPE_LABEL,
  PRINT_TYPE_LABEL,
  PRODUCT_GROUP_LABEL,
  POUCH_STYLE_LABEL,
  SEAL_TYPE_LABEL,
  SIZE_CLASS_LABEL,
  TERM,
} from "../labels.ts";

function ProductNameField({ scope, product }: { scope: string; product: ProductRow | null }) {
  return (
    <div className="guideline-input">
      <label className="guideline-input__label" htmlFor={`${scope}-name`}>
        {TERM.product_name}
      </label>
      <input
        className="guideline-input__field"
        id={`${scope}-name`}
        name="name"
        defaultValue={product?.name ?? ""}
        placeholder="Nhập tên sản phẩm..."
        required
        maxLength={200}
        data-testid={`${scope}-name`}
      />
    </div>
  );
}

function ProductSpecFields({ scope, product }: { scope: string; product: ProductRow | null }) {
  return (
    <div className="partner-form__row">
      <label className="field">
        <span className="field__label">{TERM.product_group}</span>
        <select
          className="field__input"
          name="productGroup"
          defaultValue={product?.productGroup ?? ""}
          data-testid={`${scope}-product-group`}
        >
          <option value="">—</option>
          {PRODUCT_GROUPS.map((group) => (
            <option key={group} value={group}>
              {PRODUCT_GROUP_LABEL[group]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{TERM.print_type}</span>
        <select
          className="field__input"
          name="printType"
          defaultValue={product?.printType ?? ""}
          data-testid={`${scope}-print-type`}
        >
          <option value="">—</option>
          {PRINT_TYPES.map((printType) => (
            <option key={printType} value={printType}>
              {PRINT_TYPE_LABEL[printType]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{TERM.pouch_style}</span>
        <select
          className="field__input"
          name="pouchStyle"
          defaultValue={product?.pouchStyle ?? ""}
          data-testid={`${scope}-pouch-style`}
        >
          <option value="">—</option>
          {POUCH_STYLES.map((style) => (
            <option key={style} value={style}>
              {POUCH_STYLE_LABEL[style]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{TERM.seal_type}</span>
        <select
          className="field__input"
          name="sealType"
          defaultValue={product?.sealType ?? ""}
          data-testid={`${scope}-seal-type`}
        >
          <option value="">—</option>
          {SEAL_TYPES.map((sealType) => (
            <option key={sealType} value={sealType}>
              {SEAL_TYPE_LABEL[sealType]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{TERM.closure}</span>
        <select
          className="field__input"
          name="closure"
          defaultValue={product?.closure ?? ""}
          data-testid={`${scope}-closure`}
        >
          <option value="">—</option>
          {CLOSURES.map((closure) => (
            <option key={closure} value={closure}>
              {CLOSURE_LABEL[closure]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{TERM.handle_type}</span>
        <select
          className="field__input"
          name="handleType"
          defaultValue={product?.handleType ?? "none"}
          data-testid={`${scope}-handle-type`}
        >
          {HANDLE_TYPES.map((handleType) => (
            <option key={handleType} value={handleType}>
              {HANDLE_TYPE_LABEL[handleType]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function ProductFeatureFields({ scope, product }: { scope: string; product: ProductRow | null }) {
  return (
    <fieldset className="partner-form__roles" data-testid={`${scope}-features`}>
      <legend className="field__label">{TERM.features}</legend>
      {FEATURES.map((feature) => (
        <label className="partner-form__check" key={feature}>
          <input
            type="checkbox"
            name="features"
            value={feature}
            defaultChecked={product?.features.includes(feature) ?? false}
            data-testid={`${scope}-feature-${feature}`}
          />
          <span>{FEATURE_LABEL[feature]}</span>
        </label>
      ))}
    </fieldset>
  );
}

function ProductSizeFields({ scope, product }: { scope: string; product: ProductRow | null }) {
  return (
    <div className="partner-form__row">
      <label className="field">
        <span className="field__label">{TERM.length}</span>
        <input
          className="field__input"
          type="number"
          name="lengthMm"
          defaultValue={product?.lengthMm ?? ""}
          data-testid={`${scope}-length`}
        />
      </label>
      <label className="field">
        <span className="field__label">{TERM.width}</span>
        <input
          className="field__input"
          type="number"
          name="widthMm"
          defaultValue={product?.widthMm ?? ""}
          data-testid={`${scope}-width`}
        />
      </label>
      <label className="field">
        <span className="field__label">{TERM.thickness}</span>
        <input
          className="field__input"
          type="number"
          name="thicknessMic"
          defaultValue={product?.thicknessMic ?? ""}
          data-testid={`${scope}-thickness`}
        />
      </label>
      <label className="field">
        <span className="field__label">{TERM.bottom_gusset}</span>
        <input
          className="field__input"
          type="number"
          name="bottomGussetMm"
          defaultValue={product?.bottomGussetMm ?? ""}
          data-testid={`${scope}-bottom-gusset`}
        />
      </label>
      <label className="field">
        <span className="field__label">{TERM.side_gusset}</span>
        <input
          className="field__input"
          type="number"
          name="sideGussetMm"
          defaultValue={product?.sideGussetMm ?? ""}
          data-testid={`${scope}-side-gusset`}
        />
      </label>
      <label className="field">
        <span className="field__label">{TERM.cut_pitch}</span>
        <input
          className="field__input"
          type="number"
          name="cutPitchMm"
          defaultValue={product?.cutPitchMm ?? ""}
          data-testid={`${scope}-cut-pitch`}
        />
      </label>
      <label className="field">
        <span className="field__label">{TERM.web_width}</span>
        <input
          className="field__input"
          type="number"
          name="webWidthMm"
          defaultValue={product?.webWidthMm ?? ""}
          data-testid={`${scope}-web-width`}
        />
      </label>
      <label className="field">
        <span className="field__label">{TERM.finished_width}</span>
        <input
          className="field__input"
          type="number"
          name="finishedWidthMm"
          defaultValue={product?.finishedWidthMm ?? ""}
          data-testid={`${scope}-finished-width`}
        />
      </label>
      <label className="field">
        <span className="field__label">{TERM.size_class}</span>
        <select
          className="field__input"
          name="sizeClass"
          defaultValue={product?.sizeClass ?? ""}
          data-testid={`${scope}-size-class`}
        >
          <option value="">—</option>
          {SIZE_CLASSES.map((sizeClass) => (
            <option key={sizeClass} value={sizeClass}>
              {SIZE_CLASS_LABEL[sizeClass]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{TERM.colour}</span>
        <select
          className="field__input"
          name="colour"
          defaultValue={product?.colour ?? ""}
          data-testid={`${scope}-colour`}
        >
          <option value="">—</option>
          {COLOURS.map((colour) => (
            <option key={colour} value={colour}>
              {COLOUR_LABEL[colour]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{TERM.selling_price}</span>
        <input
          className="field__input"
          type="number"
          name="sellingPrice"
          defaultValue={product?.sellingPrice ?? ""}
          data-testid={`${scope}-selling-price`}
        />
      </label>
    </div>
  );
}

export function ProductFields({ scope, product }: { scope: string; product: ProductRow | null }) {
  return (
    <>
      <ProductNameField scope={scope} product={product} />
      <ProductSpecFields scope={scope} product={product} />
      <ProductFeatureFields scope={scope} product={product} />
      <ProductSizeFields scope={scope} product={product} />
    </>
  );
}
