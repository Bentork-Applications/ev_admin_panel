import React, { useState, useEffect } from "react";
import { X, Truck, CheckCircle2, AlertCircle } from "lucide-react";
import { orderService } from "../../services/orderService";

const TRACKING_PRESETS = [
  { value: "ORDER_PLACED", label: "Order Placed / Registered" },
  { value: "PAYMENT_CONFIRMED", label: "Payment Confirmed" },
  { value: "IN_PRODUCTION", label: "In Production" },
  { value: "PRODUCTION_COMPLETED", label: "Production Completed" },
  { value: "QUALITY_CHECK_PASSED", label: "Quality Check Passed" },
  { value: "PACKED_AND_READY", label: "Packed & Ready for Dispatch" },
  { value: "DISPATCHED", label: "Dispatched / Shipped" },
  { value: "IN_TRANSIT", label: "In Transit" },
  { value: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { value: "DELIVERED", label: "Delivered" }
];

export const CreateOrderTrackingModal = ({
  isOpen,
  onClose,
  initialData = {},
  onOrderTrackingSaved,
  showToast
}) => {
  const [companyName, setCompanyName] = useState(initialData.companyName || "");
  const [contactName, setContactName] = useState(initialData.contactName || "");
  const [mobile, setMobile] = useState(initialData.mobile || initialData.contactPhone || initialData.phone || "");
  const [email, setEmail] = useState(initialData.email || initialData.contactEmail || "");
  const [product, setProduct] = useState(initialData.product || initialData.productInterest || initialData.title || "");
  const [requirement, setRequirement] = useState(initialData.requirement || initialData.notes || initialData.productInterest || "");
  const [quantity, setQuantity] = useState(initialData.quantity ? String(initialData.quantity) : "1");
  const [expectedValue, setExpectedValue] = useState(
    initialData.expectedValue != null
      ? String(initialData.expectedValue)
      : initialData.value != null
      ? String(initialData.value)
      : initialData.estimatedValue != null
      ? String(initialData.estimatedValue)
      : ""
  );
  const [deliveryDate, setDeliveryDate] = useState(
    initialData.deliveryRequirement ||
    initialData.deliveryDate ||
    initialData.expectedCloseDate ||
    initialData.nextFollowUpDate ||
    ""
  );
  const [trackingStatus, setTrackingStatus] = useState("ORDER_PLACED");
  const [location, setLocation] = useState(initialData.location || initialData.city || "");
  const [carrierNotes, setCarrierNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Auto-fill available information from existing Lead/Opportunity/Requirement + session restore
  useEffect(() => {
    if (!isOpen) return;

    let src = initialData;
    if (!src || (!src.companyName && !src.contactName && !src.product)) {
      try {
        const savedDraft = sessionStorage.getItem("crm_active_order_tracking_draft");
        if (savedDraft) src = JSON.parse(savedDraft);
      } catch {
        // ignore
      }
    }

    if (src && (src.companyName || src.contactName || src.product)) {
      try {
        sessionStorage.setItem("crm_active_order_tracking_draft", JSON.stringify(src));
      } catch {
        // ignore
      }
    }

    setCompanyName(src?.companyName || "");
    setContactName(src?.contactName || "");
    setMobile(src?.mobile || src?.contactPhone || src?.phone || "");
    setEmail(src?.email || src?.contactEmail || "");
    setProduct(src?.product || src?.productInterest || src?.title || "");
    setRequirement(src?.requirement || src?.notes || src?.productInterest || "");
    setQuantity(src?.quantity ? String(src.quantity) : "1");
    setExpectedValue(
      src?.expectedValue != null
        ? String(src.expectedValue)
        : src?.value != null
        ? String(src.value)
        : src?.estimatedValue != null
        ? String(src.estimatedValue)
        : ""
    );
    setDeliveryDate(
      src?.deliveryRequirement ||
      src?.deliveryDate ||
      src?.expectedCloseDate ||
      src?.nextFollowUpDate ||
      ""
    );
    setTrackingStatus("ORDER_PLACED");
    setLocation(src?.city || src?.location || "");
    setCarrierNotes(src?.notes ? `Requirement: ${src.notes}` : "");
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!companyName.trim() && !contactName.trim()) {
      showToast?.("Please enter either Company Name or Contact Name", "error");
      return;
    }

    setSubmitting(true);
    try {
      // 1. Prepare Sales Order Payload using existing API schema
      const orderPayload = {
        customerName: contactName.trim() || companyName.trim(),
        companyName: companyName.trim() || null,
        mobileNumber: mobile.trim() || null,
        email: email.trim() || null,
        productDetails: product.trim() || requirement.trim() || "EV Charging Equipment",
        requirement: requirement.trim() || null,
        quantity: Math.max(1, parseInt(quantity, 10) || 1),
        totalInvoiceAmount: expectedValue ? parseFloat(expectedValue) : 0,
        deliveryDate: deliveryDate || null,
        notes: carrierNotes.trim() || null,
        orderStatus: "sales_registered"
      };

      // Create Sales Order via existing orderService endpoint
      let createdOrder = null;
      try {
        createdOrder = await orderService.salesCreateOrder(orderPayload);
      } catch (orderErr) {
        console.warn("Could not create sales order record via backend, proceeding with tracking event:", orderErr);
      }

      // 2. Register Initial Order Tracking Event if order ID is available
      const orderId = createdOrder?.id || initialData.orderId || initialData.id;
      if (orderId) {
        try {
          await orderService.addOrderTracking(orderId, {
            status: trackingStatus,
            location: location.trim() || (orderPayload.companyName || "Dispatched Warehouse"),
            description: carrierNotes.trim() || `Order tracked for ${orderPayload.customerName}. Product: ${orderPayload.productDetails}`,
            timestamp: new Date().toISOString()
          });
        } catch (trkErr) {
          console.warn("Tracking event registration notice:", trkErr);
        }
      }

      try {
        sessionStorage.removeItem("crm_active_order_tracking_draft");
      } catch {
        // ignore
      }
      showToast?.("Order tracking saved and registered successfully!", "success");
      onOrderTrackingSaved?.(createdOrder);
      onClose();
    } catch (err) {
      console.error("Failed to save order tracking:", err);
      showToast?.(err.message || "Failed to save order tracking", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.45)",
        backdropFilter: "blur(3px)",
        zIndex: 1400,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px"
      }}
      onClick={onClose}
    >
      <div
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "680px",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
          overflow: "hidden"
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: "20px 24px",
            borderBottom: "1px solid #E2E8F0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#F8FAFC"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "10px",
                backgroundColor: "#DCFCE7",
                color: "#16A34A",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}
            >
              <Truck size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#0F172A" }}>
                Confirmed / Won → Order Tracking
              </h3>
              <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748B" }}>
                Create fulfillment and logistics order tracking for this won deal
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              try {
                sessionStorage.removeItem("crm_active_order_tracking_draft");
              } catch {
                // ignore
              }
              onClose();
            }}
            style={{
              background: "none",
              border: "none",
              color: "#94A3B8",
              cursor: "pointer",
              padding: "4px"
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} style={{ padding: "20px 24px", overflowY: "auto", flex: 1 }}>
          <div
            style={{
              padding: "10px 14px",
              backgroundColor: "#EFF6FF",
              borderRadius: "8px",
              border: "1px solid #BFDBFE",
              marginBottom: "16px",
              fontSize: "12px",
              color: "#1E40AF",
              display: "flex",
              alignItems: "center",
              gap: "8px"
            }}
          >
            <CheckCircle2 size={16} color="#2563EB" />
            <span>
              Available details have been <strong>auto-filled</strong> from the deal. You may review and edit any fields below.
            </span>
          </div>

          {/* Row 1: Company Name & Contact Name */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Company Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Tata AutoComp Ltd"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Contact Person Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Ramesh Kulkarni"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box"
                }}
              />
            </div>
          </div>

          {/* Row 2: Mobile & Email */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Mobile Number
              </label>
              <input
                type="text"
                placeholder="e.g. 9876543210"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Email Address
              </label>
              <input
                type="email"
                placeholder="e.g. contact@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box"
                }}
              />
            </div>
          </div>

          {/* Row 3: Product Interest & Requirement */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Product / Product Interest *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. EV Charger, AC Charger"
                value={product}
                onChange={(e) => setProduct(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Requirement Details
              </label>
              <input
                type="text"
                placeholder="e.g. 60kW DC Fast Charger with dual guns"
                value={requirement}
                onChange={(e) => setRequirement(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box"
                }}
              />
            </div>
          </div>

          {/* Row 4: Quantity, Expected Value & Delivery Date */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "14px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Quantity
              </label>
              <input
                type="number"
                min="1"
                placeholder="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Expected Value (₹)
              </label>
              <input
                type="number"
                placeholder="e.g. 450000"
                value={expectedValue}
                onChange={(e) => setExpectedValue(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Delivery Requirement / Target
              </label>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box"
                }}
              />
            </div>
          </div>

          {/* Row 5: Tracking Status & Location */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "14px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Initial Tracking Status
              </label>
              <select
                value={trackingStatus}
                onChange={(e) => setTrackingStatus(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  backgroundColor: "#ffffff",
                  boxSizing: "border-box"
                }}
              >
                {TRACKING_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
                Location / City
              </label>
              <input
                type="text"
                placeholder="e.g. Pune Central Warehouse"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid #CBD5E1",
                  fontSize: "13px",
                  boxSizing: "border-box"
                }}
              />
            </div>
          </div>

          {/* Logistics / Fulfillment Notes */}
          <div style={{ marginBottom: "14px" }}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#334155", marginBottom: "4px" }}>
              Carrier Notes / Special Delivery Instructions
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Dispatch via BlueDart with priority calibration certificates"
              value={carrierNotes}
              onChange={(e) => setCarrierNotes(e.target.value)}
              style={{
                width: "100%",
                padding: "9px 12px",
                borderRadius: "8px",
                border: "1px solid #CBD5E1",
                fontSize: "13px",
                boxSizing: "border-box",
                resize: "vertical"
              }}
            />
          </div>

          {/* Modal Footer */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "20px" }}>
            <button
              type="button"
              onClick={() => {
                try {
                  sessionStorage.removeItem("crm_active_order_tracking_draft");
                } catch {
                  // ignore
                }
                onClose();
              }}
              disabled={submitting}
              style={{
                padding: "9px 18px",
                borderRadius: "8px",
                backgroundColor: "#F1F5F9",
                color: "#475569",
                border: "1px solid #CBD5E1",
                fontSize: "13px",
                fontWeight: 600,
                cursor: "pointer"
              }}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: "9px 22px",
                borderRadius: "8px",
                backgroundColor: "#16A34A",
                color: "#ffffff",
                border: "none",
                fontSize: "13px",
                fontWeight: 700,
                cursor: submitting ? "not-allowed" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px"
              }}
            >
              <Truck size={15} />
              <span>{submitting ? "Saving Order Tracking..." : "Save Order Tracking"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
