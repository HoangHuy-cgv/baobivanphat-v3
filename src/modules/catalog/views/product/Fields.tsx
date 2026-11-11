import type { ReactNode } from "react";

import type { PartnerRow } from "../../model/partner.ts";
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

function FieldSelect({
  testId,
  label,
  name,
  value,
  children,
}: {
  testId: string;
  label: string;
  name: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <select className="field__input" name={name} defaultValue={value} data-testid={testId}>
        {children}
      </select>
    </label>
  );
}

function SizeNumber({
  scope,
  field,
  label,
  name,
  value,
}: {
  scope: string;
  field: string;
  label: string;
  name: string;
  value: string | number;
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input
        className="field__input"
        type="number"
        name={name}
        defaultValue={value}
        data-testid={`${scope}-${field}`}
      />
    </label>
  );
}

function ProductSpecFields({ scope, product }: { scope: string; product: ProductRow | null }) {
  return (
    <div className="partner-form__row">
      <FieldSelect
        testId={`${scope}-product-group`}
        label={TERM.product_group}
        name="productGroup"
        value={product?.productGroup ?? ""}
      >
        <option value="">—</option>
        {PRODUCT_GROUPS.map((group) => (
          <option key={group} value={group}>
            {PRODUCT_GROUP_LABEL[group]}
          </option>
        ))}
      </FieldSelect>
      <FieldSelect
        testId={`${scope}-print-type`}
        label={TERM.print_type}
        name="printType"
        value={product?.printType ?? ""}
      >
        <option value="">—</option>
        {PRINT_TYPES.map((printType) => (
          <option key={printType} value={printType}>
            {PRINT_TYPE_LABEL[printType]}
          </option>
        ))}
      </FieldSelect>
      <FieldSelect
        testId={`${scope}-pouch-style`}
        label={TERM.pouch_style}
        name="pouchStyle"
        value={product?.pouchStyle ?? ""}
      >
        <option value="">—</option>
        {POUCH_STYLES.map((style) => (
          <option key={style} value={style}>
            {POUCH_STYLE_LABEL[style]}
          </option>
        ))}
      </FieldSelect>
      <FieldSelect
        testId={`${scope}-seal-type`}
        label={TERM.seal_type}
        name="sealType"
        value={product?.sealType ?? ""}
      >
        <option value="">—</option>
        {SEAL_TYPES.map((sealType) => (
          <option key={sealType} value={sealType}>
            {SEAL_TYPE_LABEL[sealType]}
          </option>
        ))}
      </FieldSelect>
      <FieldSelect
        testId={`${scope}-closure`}
        label={TERM.closure}
        name="closure"
        value={product?.closure ?? ""}
      >
        <option value="">—</option>
        {CLOSURES.map((closure) => (
          <option key={closure} value={closure}>
            {CLOSURE_LABEL[closure]}
          </option>
        ))}
      </FieldSelect>
      <FieldSelect
        testId={`${scope}-handle-type`}
        label={TERM.handle_type}
        name="handleType"
        value={product?.handleType ?? "none"}
      >
        {HANDLE_TYPES.map((handleType) => (
          <option key={handleType} value={handleType}>
            {HANDLE_TYPE_LABEL[handleType]}
          </option>
        ))}
      </FieldSelect>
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
      <SizeNumber
        scope={scope}
        field="length"
        label={TERM.length}
        name="lengthMm"
        value={product?.lengthMm ?? ""}
      />
      <SizeNumber
        scope={scope}
        field="width"
        label={TERM.width}
        name="widthMm"
        value={product?.widthMm ?? ""}
      />
      <SizeNumber
        scope={scope}
        field="thickness"
        label={TERM.thickness}
        name="thicknessMic"
        value={product?.thicknessMic ?? ""}
      />
      <SizeNumber
        scope={scope}
        field="bottom-gusset"
        label={TERM.bottom_gusset}
        name="bottomGussetMm"
        value={product?.bottomGussetMm ?? ""}
      />
      <SizeNumber
        scope={scope}
        field="side-gusset"
        label={TERM.side_gusset}
        name="sideGussetMm"
        value={product?.sideGussetMm ?? ""}
      />
      <SizeNumber
        scope={scope}
        field="cut-pitch"
        label={TERM.cut_pitch}
        name="cutPitchMm"
        value={product?.cutPitchMm ?? ""}
      />
      <SizeNumber
        scope={scope}
        field="web-width"
        label={TERM.web_width}
        name="webWidthMm"
        value={product?.webWidthMm ?? ""}
      />
      <SizeNumber
        scope={scope}
        field="finished-width"
        label={TERM.finished_width}
        name="finishedWidthMm"
        value={product?.finishedWidthMm ?? ""}
      />
      <FieldSelect
        testId={`${scope}-size-class`}
        label={TERM.size_class}
        name="sizeClass"
        value={product?.sizeClass ?? ""}
      >
        <option value="">—</option>
        {SIZE_CLASSES.map((sizeClass) => (
          <option key={sizeClass} value={sizeClass}>
            {SIZE_CLASS_LABEL[sizeClass]}
          </option>
        ))}
      </FieldSelect>
      <FieldSelect
        testId={`${scope}-colour`}
        label={TERM.colour}
        name="colour"
        value={product?.colour ?? ""}
      >
        <option value="">—</option>
        {COLOURS.map((colour) => (
          <option key={colour} value={colour}>
            {COLOUR_LABEL[colour]}
          </option>
        ))}
      </FieldSelect>
      <SizeNumber
        scope={scope}
        field="selling-price"
        label={TERM.selling_price}
        name="sellingPrice"
        value={product?.sellingPrice ?? ""}
      />
      <label className="field">
        <span className="field__label">{TERM.material_spec_product}</span>
        <input
          className="field__input"
          type="text"
          name="materialSpec"
          maxLength={200}
          placeholder="Vd: PET / MPET / PE Sữa"
          defaultValue={product?.materialSpec ?? ""}
          data-testid={`${scope}-material-spec`}
        />
      </label>
    </div>
  );
}

export function ProductFields({
  scope,
  product,
  partners = [],
}: {
  scope: string;
  product: ProductRow | null;
  partners?: readonly PartnerRow[];
}) {
  const customers = partners.filter((entry) => entry.status === "active" && entry.customer !== null);
  return (
    <>
      <ProductNameField scope={scope} product={product} />
      {customers.length > 0 || product?.customerId ? (
        <FieldSelect
          testId={`${scope}-customer`}
          label="Khách hàng sở hữu (hàng thiết kế riêng)"
          name="customerId"
          value={product?.customerId ?? ""}
        >
          <option value="">Chung / Chưa gán khách</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name}
            </option>
          ))}
        </FieldSelect>
      ) : null}
      <ProductSpecFields scope={scope} product={product} />
      <ProductFeatureFields scope={scope} product={product} />
      <ProductSizeFields scope={scope} product={product} />
    </>
  );
}
