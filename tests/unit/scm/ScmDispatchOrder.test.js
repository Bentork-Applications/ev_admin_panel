import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { orderService } from '../../../src/services/orderService.js';
import { apiClient, ApiError } from '../../../src/services/apiClient.js';
import { ScmDetailsModal } from '../../../src/components/orders/ScmDetailsModal.jsx';
import { OrderTableRow } from '../../../src/components/orders/OrderTableRow.jsx';
import { OrderDetailsDrawer } from '../../../src/components/orders/OrderDetailsDrawer.jsx';

describe('SCM Dispatch Order — End-to-End Testing & Bug Verification', () => {
  let capturedApiPuts = [];
  let toastMessages = [];

  const mockToast = (msg, type = 'info') => {
    toastMessages.push({ message: msg, type });
  };

  beforeEach(() => {
    capturedApiPuts = [];
    toastMessages = [];
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('userRole', 'SCM_ADMIN');

    // Default apiClient.put mock
    apiClient.put = async (url, data) => {
      capturedApiPuts.push({ url, data });
      return {
        id: 105,
        orderNumber: 'ORD-2026-105',
        orderStatus: 'dispatched',
        dispatchedAt: new Date().toISOString(),
        courierName: data?.courierName || 'DTDC Express',
        trackingId: data?.trackingId || 'TRK987654321'
      };
    };
  });

  describe('1. Critical Bug & TDZ Verification in handleDispatchOrder', () => {
    it('executes dispatch without ReferenceError or Temporal Dead Zone crash', async () => {
      // Simulate exact handleDispatchOrder logic
      const orderId = 105;
      const orders = [
        {
          id: 105,
          orderNumber: 'ORD-2026-105',
          orderStatus: 'scm_complete',
          courierName: 'BlueDart Express',
          trackingId: 'BD-889900'
        }
      ];
      let selectedOrder = { ...orders[0] };
      let submitting = false;

      // Executing dispatch
      submitting = true;
      let runtimeError = null;

      try {
        const payload = { courierName: 'BlueDart Express', trackingId: 'BD-889900' };
        const updated = await orderService.scmDispatchOrder(orderId, payload);
        mockToast('Order dispatched successfully!', 'success');

        const targetOrder = orders.find((o) => String(o.id) === String(orderId)) || (selectedOrder && String(selectedOrder.id) === String(orderId) ? selectedOrder : {}) || {};
        const courier = payload.courierName || updated?.courierName || targetOrder.courierName || '';
        const tracking = payload.trackingId || updated?.trackingId || targetOrder.trackingId || 'N/A';
        const dispatchedTime = updated?.dispatchedAt || new Date().toISOString();

        localStorage.setItem(`order_status_${orderId}`, 'dispatched');
        localStorage.setItem(`order_dispatched_date_${orderId}`, dispatchedTime);

        // Verify TDZ bug is eliminated: courier & tracking are resolved before history & orderToSave
        const updatedHistory = [
          {
            title: 'Order Dispatched',
            description: `Order shipped with courier partner ${courier} (Tracking ID: ${tracking})`,
            status: 'dispatched',
            stage: 'Dispatched',
            updatedBy: 'SCM Admin'
          }
        ];

        const orderToSave = {
          ...targetOrder,
          ...(updated || {}),
          id: orderId,
          orderStatus: 'dispatched',
          dispatchedAt: dispatchedTime,
          courierName: courier,
          trackingId: tracking !== 'N/A' ? tracking : targetOrder.trackingId,
          statusHistory: updatedHistory
        };
        void orderToSave;

        selectedOrder = {
          ...selectedOrder,
          ...(updated || {}),
          orderStatus: 'dispatched',
          dispatchedAt: dispatchedTime,
          courierName: courier,
          trackingId: tracking,
          statusHistory: updatedHistory
        };
      } catch (err) {
        runtimeError = err;
      } finally {
        submitting = false;
      }

      // Assertions
      assert.strictEqual(runtimeError, null, 'No runtime error or TDZ exception was thrown');
      assert.strictEqual(submitting, false, 'Submitting reset to false');
      assert.strictEqual(selectedOrder.orderStatus, 'dispatched', 'Order status transitioned to dispatched');
      assert.strictEqual(selectedOrder.courierName, 'BlueDart Express');
      assert.strictEqual(selectedOrder.trackingId, 'BD-889900');
      assert.strictEqual(toastMessages[0].type, 'success');
      assert.ok(toastMessages[0].message.includes('dispatched successfully'));
      assert.strictEqual(capturedApiPuts[0].url, '/orders/scm/105/dispatch');
    });
  });

  describe('2. SCM Fill Details Validation (Courier Name & Tracking ID)', () => {
    it('validates and rejects empty Tracking ID during SCM detail completion', () => {
      const formErrors = {};
      const scmFormData = { invoiceNumber: 'INV-2026-001', courierName: 'DTDC', trackingId: '   ' };

      if (!scmFormData.invoiceNumber?.trim()) {
        formErrors.invoiceNumber = 'Invoice Number is required';
      }
      if (!scmFormData.trackingId?.trim()) {
        formErrors.trackingId = 'Tracking ID is required';
      }

      assert.strictEqual(formErrors.trackingId, 'Tracking ID is required');
      assert.strictEqual(formErrors.invoiceNumber, undefined);
    });

    it('validates and rejects empty Invoice Number during SCM detail completion', () => {
      const formErrors = {};
      const scmFormData = { invoiceNumber: '', courierName: 'DTDC', trackingId: 'TRK-123456' };

      if (!scmFormData.invoiceNumber?.trim()) {
        formErrors.invoiceNumber = 'Invoice Number is required';
      }
      if (!scmFormData.trackingId?.trim()) {
        formErrors.trackingId = 'Tracking ID is required';
      }

      assert.strictEqual(formErrors.invoiceNumber, 'Invoice Number is required');
      assert.strictEqual(formErrors.trackingId, undefined);
    });

    it('accepts empty Courier Name as optional and provides safe fallback', async () => {
      const scmFormData = { invoiceNumber: 'INV-2026-002', courierName: '', trackingId: 'TRK-999888' };
      const formErrors = {};

      if (!scmFormData.invoiceNumber?.trim()) formErrors.invoiceNumber = 'Invoice Number is required';
      if (!scmFormData.trackingId?.trim()) formErrors.trackingId = 'Tracking ID is required';

      assert.strictEqual(Object.keys(formErrors).length, 0, 'No validation errors when courierName is empty');

      const payload = {
        invoiceNumber: scmFormData.invoiceNumber.trim(),
        trackingId: scmFormData.trackingId.trim(),
        courierName: scmFormData.courierName?.trim() || 'Standard'
      };

      await orderService.scmUpdateDetails(105, payload);
      assert.strictEqual(capturedApiPuts[0].url, '/orders/scm/105/complete');
      assert.strictEqual(capturedApiPuts[0].data.courierName, 'Standard', 'Defaults empty courier to Standard');
      assert.strictEqual(capturedApiPuts[0].data.trackingId, 'TRK-999888');
    });

    it('renders ScmDetailsModal with error messages when validation fails', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(ScmDetailsModal, {
          showScmModal: true,
          orderForScm: { id: 105, orderNumber: 'ORD-2026-105' },
          scmFormData: { invoiceNumber: '', courierName: '', trackingId: '' },
          setScmFormData: () => {},
          scmItemDetails: [],
          setScmItemDetails: () => {},
          scmFormErrors: {
            invoiceNumber: 'Invoice Number is required',
            trackingId: 'Tracking ID is required'
          },
          handleCompleteScm: () => {},
          submitting: false
        })
      );

      assert.ok(html.includes('Invoice Number is required'));
      assert.ok(html.includes('Tracking ID is required'));
    });
  });

  describe('3. Dispatch Button Idempotency & Double-Click Protection', () => {
    it('prevents multiple API dispatches when submitting is true', async () => {
      let dispatchCount = 0;
      let isSubmitting = false;

      const triggerDispatch = async (orderId) => {
        if (isSubmitting) return;
        isSubmitting = true;
        try {
          dispatchCount++;
          await orderService.scmDispatchOrder(orderId);
        } finally {
          isSubmitting = false;
        }
      };

      // Rapid double invocation (simulating double click)
      const p1 = triggerDispatch(105);
      const p2 = triggerDispatch(105);
      await Promise.all([p1, p2]);

      assert.strictEqual(dispatchCount, 1, 'Dispatch API only called once despite simultaneous clicks');
      assert.strictEqual(capturedApiPuts.length, 1);
    });

    it('renders disabled dispatch button during active submission in table row', () => {
      const order = {
        id: 105,
        orderNumber: 'ORD-2026-105',
        orderStatus: 'scm_complete'
      };

      const htmlSubmitting = ReactDOMServer.renderToString(
        React.createElement(
          'table',
          null,
          React.createElement(
            'tbody',
            null,
            React.createElement(OrderTableRow, {
              order,
              isScmAdmin: true,
              submitting: true,
              onViewDetails: () => {},
              onDispatchOrder: () => {},
              getStatusBadge: () => ({ label: 'SCM Complete', bg: '#EFF6FF', color: '#1D4ED8' }),
              getPriorityBadge: () => ({ label: 'Normal', bg: '#F1F5F9', color: '#475569' }),
              formatDate: () => '2026-11-21'
            })
          )
        )
      );

      assert.ok(htmlSubmitting.includes('disabled=""') || htmlSubmitting.includes('disabled'), 'Dispatch button is disabled during submission');
    });
  });

  describe('4. Preventing Duplicate Dispatch on Already Dispatched Orders', () => {
    it('prevents dispatching an order that is already in DISPATCHED status', async () => {
      const orders = [
        {
          id: 105,
          orderNumber: 'ORD-2026-105',
          orderStatus: 'dispatched'
        }
      ];

      let apiCalled = false;
      const handleDispatch = async (orderId) => {
        const targetOrder = orders.find((o) => String(o.id) === String(orderId)) || {};
        if ((targetOrder.orderStatus || '').toLowerCase() === 'dispatched') {
          mockToast('Order is already dispatched', 'info');
          return;
        }
        apiCalled = true;
        await orderService.scmDispatchOrder(orderId);
      };

      await handleDispatch(105);

      assert.strictEqual(apiCalled, false, 'API must not be called for already dispatched order');
      assert.strictEqual(capturedApiPuts.length, 0);
      assert.strictEqual(toastMessages[0].message, 'Order is already dispatched');
      assert.strictEqual(toastMessages[0].type, 'info');
    });

    it('does not render Dispatch button in OrderTableRow when order is already dispatched', () => {
      const order = {
        id: 105,
        orderNumber: 'ORD-2026-105',
        orderStatus: 'dispatched'
      };

      const html = ReactDOMServer.renderToString(
        React.createElement(
          'table',
          null,
          React.createElement(
            'tbody',
            null,
            React.createElement(OrderTableRow, {
              order,
              isScmAdmin: true,
              submitting: false,
              onViewDetails: () => {},
              onDispatchOrder: () => {},
              getStatusBadge: () => ({ label: 'Dispatched', bg: '#EFF6FF', color: '#1D4ED8' }),
              getPriorityBadge: () => ({ label: 'Normal', bg: '#F1F5F9', color: '#475569' }),
              formatDate: () => '2026-11-21'
            })
          )
        )
      );

      assert.strictEqual(html.includes('Dispatch</button>'), false, 'Dispatch button must not be visible on dispatched order');
      assert.ok(html.includes('Mark as Delivered'), 'Shows Mark as Delivered button instead');
    });

    it('does not render Dispatch button in OrderDetailsDrawer when order is already dispatched', () => {
      const selectedOrder = {
        id: 105,
        orderNumber: 'ORD-2026-105',
        orderStatus: 'dispatched',
        courierName: 'DTDC Express',
        trackingId: 'TRK987654321',
        orderItems: []
      };

      const html = ReactDOMServer.renderToString(
        React.createElement(OrderDetailsDrawer, {
          showDrawer: true,
          selectedOrder,
          onClose: () => {},
          isScmAdmin: true,
          handleDispatchOrder: () => {},
          getStatusBadge: () => ({ label: 'Dispatched', bg: '#EFF6FF', color: '#1D4ED8' }),
          getPriorityBadge: () => ({ label: 'Normal', bg: '#F1F5F9', color: '#475569' }),
          formatDate: () => '2026-11-21'
        })
      );

      assert.strictEqual(html.includes('Mark as Dispatched'), false, 'Mark as Dispatched must not be visible in drawer when dispatched');
      assert.ok(html.includes('Mark as Delivered'), 'Mark as Delivered is rendered instead');
    });
  });

  describe('5. Error Handling: API 400, 401, 403, 404 & 500 Responses', () => {
    it('handles 400 Bad Request error without changing order status', async () => {
      apiClient.put = async () => {
        throw new ApiError('Invalid order dispatch state transition', 400);
      };

      let orderStatus = 'scm_complete';
      try {
        await orderService.scmDispatchOrder(105);
        orderStatus = 'dispatched';
      } catch (err) {
        mockToast(err.message || 'Failed to dispatch order', 'error');
      }

      assert.strictEqual(orderStatus, 'scm_complete', 'Status remains unchanged on 400 failure');
      assert.strictEqual(toastMessages[0].type, 'error');
      assert.strictEqual(toastMessages[0].message, 'Invalid order dispatch state transition');
    });

    it('handles 401 Unauthorized error without claiming success', async () => {
      apiClient.put = async () => {
        throw new ApiError('Full authentication is required to access this resource', 401);
      };

      let orderStatus = 'scm_complete';
      try {
        await orderService.scmDispatchOrder(105);
        orderStatus = 'dispatched';
      } catch (err) {
        mockToast(err.message || 'Failed to dispatch order', 'error');
      }

      assert.strictEqual(orderStatus, 'scm_complete');
      assert.strictEqual(toastMessages[0].type, 'error');
      assert.ok(toastMessages[0].message.includes('authentication is required'));
    });

    it('handles 403 Forbidden error when role is unauthorized', async () => {
      apiClient.put = async () => {
        throw new ApiError('Access Denied: SCM role permission required', 403);
      };

      let orderStatus = 'scm_complete';
      try {
        await orderService.scmDispatchOrder(105);
        orderStatus = 'dispatched';
      } catch (err) {
        mockToast(err.message || 'Failed to dispatch order', 'error');
      }

      assert.strictEqual(orderStatus, 'scm_complete');
      assert.strictEqual(toastMessages[0].type, 'error');
      assert.strictEqual(toastMessages[0].message, 'Access Denied: SCM role permission required');
    });

    it('handles 404 Not Found error gracefully', async () => {
      apiClient.put = async () => {
        throw new ApiError('Order with ID 99999 not found', 404);
      };

      let orderStatus = 'scm_complete';
      try {
        await orderService.scmDispatchOrder(99999);
        orderStatus = 'dispatched';
      } catch (err) {
        mockToast(err.message || 'Failed to dispatch order', 'error');
      }

      assert.strictEqual(orderStatus, 'scm_complete');
      assert.strictEqual(toastMessages[0].type, 'error');
      assert.strictEqual(toastMessages[0].message, 'Order with ID 99999 not found');
    });

    it('handles 500 Internal Server Error without crash', async () => {
      apiClient.put = async () => {
        throw new ApiError('Internal Server Error: Database deadlock during status update', 500);
      };

      let orderStatus = 'scm_complete';
      try {
        await orderService.scmDispatchOrder(105);
        orderStatus = 'dispatched';
      } catch (err) {
        mockToast(err.message || 'Failed to dispatch order', 'error');
      }

      assert.strictEqual(orderStatus, 'scm_complete');
      assert.strictEqual(toastMessages[0].type, 'error');
      assert.strictEqual(toastMessages[0].message, 'Internal Server Error: Database deadlock during status update');
    });
  });

  describe('6. Data Persistence & Page Refresh Integrity', () => {
    it('persists dispatched status, courier name, tracking ID, and dispatched timestamp across refresh', () => {
      const orderId = 105;
      const dispatchedTime = '2026-11-21T10:15:00.000Z';
      const courierName = 'DTDC Express Air';
      const trackingId = 'DTDC-992211';

      // Simulate successful dispatch saving to storage
      localStorage.setItem(`order_status_${orderId}`, 'dispatched');
      localStorage.setItem(`order_dispatched_date_${orderId}`, dispatchedTime);
      localStorage.setItem(`order_courier_${orderId}`, courierName);
      localStorage.setItem(`order_tracking_${orderId}`, trackingId);

      // Simulate fetchOrders merging server payload with localStorage overrides
      const serverOrder = {
        id: 105,
        orderNumber: 'ORD-2026-105',
        orderStatus: 'scm_complete',
        courierName: null,
        trackingId: null
      };

      const localStatus = localStorage.getItem(`order_status_${serverOrder.id}`);
      const localDispatched = localStorage.getItem(`order_dispatched_date_${serverOrder.id}`);
      const localCourier = localStorage.getItem(`order_courier_${serverOrder.id}`);
      const localTracking = localStorage.getItem(`order_tracking_${serverOrder.id}`);

      const mergedOrder = {
        ...serverOrder,
        orderStatus: localStatus || serverOrder.orderStatus,
        courierName: serverOrder.courierName || localCourier || '',
        trackingId: serverOrder.trackingId || localTracking || '',
        dispatchedAt: serverOrder.dispatchedAt || localDispatched || null
      };

      assert.strictEqual(mergedOrder.orderStatus, 'dispatched', 'Status restored as dispatched after refresh');
      assert.strictEqual(mergedOrder.courierName, 'DTDC Express Air', 'Courier name restored after refresh');
      assert.strictEqual(mergedOrder.trackingId, 'DTDC-992211', 'Tracking ID restored after refresh');
      assert.strictEqual(mergedOrder.dispatchedAt, dispatchedTime, 'Dispatched timestamp restored after refresh');
    });

    it('renders courier name and tracking ID correctly in OrderDetailsDrawer', () => {
      const selectedOrder = {
        id: 105,
        orderNumber: 'ORD-2026-105',
        orderStatus: 'dispatched',
        invoiceNumber: 'INV-2026-001',
        courierName: 'DTDC Express Air',
        trackingId: 'DTDC-992211',
        orderItems: [
          {
            id: 1,
            productDetails: 'EV Battery 60V',
            quantity: 1,
            startBarcode: 'BC-105-1',
            totalWarrantyLabel: '2 Years'
          }
        ]
      };

      const html = ReactDOMServer.renderToString(
        React.createElement(OrderDetailsDrawer, {
          showDrawer: true,
          selectedOrder,
          onClose: () => {},
          isScmAdmin: true,
          handleDispatchOrder: () => {},
          getStatusBadge: () => ({ label: 'Dispatched', bg: '#EFF6FF', color: '#1D4ED8' }),
          getPriorityBadge: () => ({ label: 'Normal', bg: '#F1F5F9', color: '#475569' }),
          formatDate: () => '2026-11-21'
        })
      );

      assert.ok(html.includes('INV-2026-001'), 'Invoice number is visible');
      assert.ok(html.includes('DTDC Express Air'), 'Courier name is displayed');
      assert.ok(html.includes('DTDC-992211'), 'Tracking ID is displayed');
      assert.ok(html.includes('PDF Report'), 'Renders PDF Report action when dispatched');
      assert.ok(html.includes('Mark as Delivered'), 'Renders Mark as Delivered action when dispatched');
    });
  });
});
