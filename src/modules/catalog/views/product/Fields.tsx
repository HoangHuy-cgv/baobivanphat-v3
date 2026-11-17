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

type SelectOption = { value: string; label: string };

const SPEC_SELECTS: {
  field: string;
  label: string;
  name: string;
  value: (product: ProductRow | null) => string;
  options: SelectOption[];
}[] = [
  {
    field: "product-group",
    label: TERM.product_group,
    name: "productGroup",
    value: (product) => product?.productGroup ?? "",
    options: [
      { value: "", label: "—" },
      ...PRODUCT_GROUPS.map((group) => ({ value: group, label: PRODUCT_GROUP_LABEL[group] })),
    ],
  },
  {
    field: "print-type",
    label: TERM.print_type,
    name: "printType",
    value: (product) => product?.printType ?? "",
    options: [
      { value: "", label: "—" },
      ...PRINT_TYPES.map((printType) => ({ value: printType, label: PRINT_TYPE_LABEL[printType] })),
    ],
  },
  {
    field: "pouch-style",
    label: TERM.pouch_style,
    name: "pouchStyle",
    value: (product) => product?.pouchStyle ?? "",
    options: [
      { value: "", label: "—" },
      ...POUCH_STYLES.map((style) => ({ value: style, label: POUCH_STYLE_LABEL[style] })),
    ],
  },
  {
    field: "seal-type",
    label: TERM.seal_type,
    name: "sealType",
    value: (product) => product?.sealType ?? "",
    options: [
      { value: "", label: "—" },
      ...SEAL_TYPES.map((sealType) => ({ value: sealType, label: SEAL_TYPE_LABEL[sealType] })),
    ],
  },
  {
    field: "closure",
    label: TERM.closure,
    name: "closure",
    value: (product) => product?.closure ?? "",
    options: [
      { value: "", label: "—" },
      ...CLOSURES.map((closure) => ({ value: closure, label: CLOSURE_LABEL[closure] })),
    ],
  },
  {
    field: "handle-type",
    label: TERM.handle_type,
    name: "handleType",
    value: (product) => product?.handleType ?? "none",
    options: HANDLE_TYPES.map((handleType) => ({
      value: handleType,
      label: HANDLE_TYPE_LABEL[handleType],
    })),
  },
];

function ProductSpecFields({ scope, product }: { scope: string; product: ProductRow | null }) {
  return (
    <div className="partner-form__row">
      {SPEC_SELECTS.map((field) => (
        <FieldSelect
          key={field.field}
          testId={`${scope}-${field.field}`}
          label={field.label}
          name={field.name}
          value={field.value(product)}
        >
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </FieldSelect>
      ))}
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

const SIZE_NUMBERS: {
  field: string;
  label: string;
  name: string;
  value: (product: ProductRow | null) => number | "";
}[] = [
  { field: "length", label: TERM.length, name: "lengthMm", value: (product) => product?.lengthMm ?? "" },
  { field: "width", label: TERM.width, name: "widthMm", value: (product) => product?.widthMm ?? "" },
  {
    field: "thickness",
    label: TERM.thickness,
    name: "thicknessMic",
    value: (product) => product?.thicknessMic ?? "",
  },
  {
    field: "bottom-gusset",
    label: TERM.bottom_gusset,
    name: "bottomGussetMm",
    value: (product) => product?.bottomGussetMm ?? "",
  },
  {
    field: "side-gusset",
    label: TERM.side_gusset,
    name: "sideGussetMm",
    value: (product) => product?.sideGussetMm ?? "",
  },
  {
    field: "cut-pitch",
    label: TERM.cut_pitch,
    name: "cutPitchMm",
    value: (product) => product?.cutPitchMm ?? "",
  },
  {
    field: "web-width",
    label: TERM.web_width,
    name: "webWidthMm",
    value: (product) => product?.webWidthMm ?? "",
  },
  {
    field: "finished-width",
    label: TERM.finished_width,
    name: "finishedWidthMm",
    value: (product) => product?.finishedWidthMm ?? "",
  },
];

function ProductSizeFields({ scope, product }: { scope: string; product: ProductRow | null }) {
  return (
    <div className="partner-form__row">
      {SIZE_NUMBERS.map((field) => (
        <SizeNumber
          key={field.field}
          scope={scope}
          field={field.field}
          label={field.label}
          name={field.name}
          value={field.value(product)}
        />
      ))}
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
