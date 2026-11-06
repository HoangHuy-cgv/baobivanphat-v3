import { useState } from "react";
import { Form } from "react-router";

import { SalesDrawer } from "./OrderDrawer.tsx";

export type OptionCustomer = { id: string; code: string; name: string };
export type OptionProduct = { id: string; name: string; productGroup: string; printType: string };

type DraftLine = { productId: string; quantity: string; unitPrice: string; route: string };

const EMPTY_LINE: DraftLine = { productId: "", quantity: "", unitPrice: "", route: "" };

export function OrderCreate({
  isOpen,
  onClose,
  customers,
  products,
}: {
  isOpen: boolean;
  onClose: () => void;
  customers: OptionCustomer[];
  products: OptionProduct[];
}) {
  const [lines, setLines] = useState<DraftLine[]>([{ ...EMPTY_LINE }]);

  function setLine(index: number, patch: Partial<DraftLine>) {
    setLines((current) => current.map((line, at) => (at === index ? { ...line, ...patch } : line)));
  }

  return (
    <SalesDrawer isOpen={isOpen} title="Thêm đơn hàng" onClose={onClose}>
      <Form method="post" data-testid="create-order">
        <div className="sales-drawer-body">
          <input type="hidden" name="intent" value="create" />
          <input type="hidden" name="lines" value={JSON.stringify(lines)} />
          <label className="sales-field">
            <span>Khách hàng</span>
            <select name="customerId" data-testid="create-order-customer">
              <option value="">—</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sales-field">
            <span>Nhãn hàng</span>
            <input name="brand" data-testid="create-order-brand" />
          </label>
          <label className="sales-field">
            <span>Kiểu in</span>
            <select name="orderType" data-testid="create-order-type">
              <option value="">Không in</option>
              <option value="new_print">In mới</option>
              <option value="reprint">Tái bản</option>
              <option value="reprint_edit">Tái bản chỉnh sửa</option>
            </select>
          </label>
          {lines.map((line, index) => (
            <fieldset key={index} className="sales-line" data-testid="create-order-line">
              <legend>Dòng {index + 1}</legend>
              <select
                value={line.productId}
                onChange={(event) => setLine(index, { productId: event.target.value })}
                aria-label="Sản phẩm"
                data-testid="create-line-product"
              >
                <option value="">—</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
              <input
                value={line.quantity}
                onChange={(event) => setLine(index, { quantity: event.target.value })}
                inputMode="numeric"
                placeholder="Số lượng"
                aria-label="Số lượng"
                data-testid="create-line-quantity"
              />
              <input
                value={line.unitPrice}
                onChange={(event) => setLine(index, { unitPrice: event.target.value })}
                inputMode="numeric"
                placeholder="Đơn giá (trống nếu xin giá)"
                aria-label="Đơn giá"
                data-testid="create-line-price"
              />
              <select
                value={line.route}
                onChange={(event) => setLine(index, { route: event.target.value })}
                aria-label="Route"
                data-testid="create-line-route"
              >
                <option value="">Route</option>
                <option value="in_house">Tự sản xuất</option>
                <option value="combine">Kết hợp</option>
                <option value="trading">Thương mại</option>
              </select>
            </fieldset>
          ))}
          <button
            type="button"
            data-testid="create-line-add"
            onClick={() => setLines((current) => [...current, { ...EMPTY_LINE }])}
          >
            Thêm dòng
          </button>
        </div>
        <div className="sales-drawer-footer">
          <button type="submit" data-testid="create-order-submit">Lưu</button>
        </div>
      </Form>
    </SalesDrawer>
  );
}
