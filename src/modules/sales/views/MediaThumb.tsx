export function MediaThumb({
  printType,
  designFileKey,
}: {
  printType: string;
  designFileKey: string | null;
}) {
  return (
    <div className="order-thumb quote-media-thumb">
      {printType === "no_print" ? (
        <span className="sales-hint">Không in</span>
      ) : designFileKey ? (
        <span>{designFileKey}</span>
      ) : (
        <span className="sales-hint">Hình chụp / mẫu</span>
      )}
    </div>
  );
}
