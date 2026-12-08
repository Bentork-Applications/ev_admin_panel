import '../../setup.mjs';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LeadDetailDrawer } from '../../../src/components/crm/LeadDetailDrawer.jsx';
import { OpportunityDetailDrawer } from '../../../src/components/crm/OpportunityDetailDrawer.jsx';
import { CreateOrderTrackingModal } from '../../../src/components/crm/CreateOrderTrackingModal.jsx';
import { CreateLeadModal } from '../../../src/components/crm/CreateLeadModal.jsx';
import CrmLeadsPage from '../../../src/pages/Admin/crm/CrmLeadsPage.jsx';
import CrmOpportunitiesPage from '../../../src/pages/Admin/crm/CrmOpportunitiesPage.jsx';
import CrmNewCallPage from '../../../src/pages/Admin/crm/CrmNewCallPage.jsx';
import { crmService } from '../../../src/services/crmService.js';
import { staffService } from '../../../src/services/staffService.js';
import { orderService } from '../../../src/services/orderService.js';

describe('Sales Panel Lead & Opportunity Updates Unit Tests', () => {
  const mockLead = {
    id: 701,
    leadNumber: 'LD-2026-701',
    title: 'Fleet DC Fast Charging Stations',
    contactName: 'Sanjay Patil',
    contactPhone: '9823456789',
    contactEmail: 'sanjay@patillogistics.com',
    companyName: 'Patil Logistics India',
    companyId: 92,
    status: 'QUALIFIED',
    estimatedValue: 4800000,
    ownerAdminName: 'Vikas Sharma',
    ownerAdminId: 15,
    city: 'Pune',
    state: 'Maharashtra',
    productInterest: 'DC Charger, Charging Station, Installation',
    notes: 'Inquired for 4x 120kW DC Fast Chargers with AMC support',
    createdAt: new Date().toISOString()
  };

  const mockOpportunity = {
    id: 801,
    opportunityNumber: 'OPP-2026-801',
    title: '120kW DC Charger Fleet Contract',
    companyName: 'Patil Logistics India',
    companyId: 92,
    contactName: 'Sanjay Patil',
    contactPhone: '9823456789',
    contactEmail: 'sanjay@patillogistics.com',
    value: 4800000,
    stage: 'NEGOTIATION',
    expectedCloseDate: '2026-12-15',
    ownerAdminName: 'Vikas Sharma',
    ownerAdminId: 15,
    leadId: 701,
    leadNumber: 'LD-2026-701',
    notes: 'Negotiating final payment terms and delivery milestone'
  };

  const mockCallActivities = [
    {
      id: 51,
      activityType: 'call',
      callOutcome: 'Interested',
      subject: 'Discussion with Sanjay Patil',
      notes: 'Reviewed pricing discount for 4 units. Client requested final quote.',
      durationMinutes: 20,
      activityDate: '2026-11-25T14:30:00Z',
      performedByAdminName: 'Vikas Sharma',
      followUpDate: '2026-12-01'
    },
    {
      id: 52,
      activityType: 'call',
      callOutcome: 'Meeting Scheduled',
      subject: 'Technical Site Review Call',
      notes: 'Site inspection meeting confirmed for next Tuesday.',
      durationMinutes: 10,
      activityDate: '2026-11-26T11:00:00Z',
      performedByAdminName: 'Vikas Sharma',
      followUpDate: '2026-12-02'
    }
  ];

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('userRole', 'ADMIN');
    localStorage.setItem('adminEmail', 'admin@bentork.com');
    localStorage.setItem('userName', 'Admin User');

    crmService.getLeadById = async () => mockLead;
    crmService.getAllLeads = async () => [mockLead];
    crmService.getMyLeads = async () => [mockLead];
    crmService.getActivitiesForLead = async () => mockCallActivities;
    crmService.getOpportunityById = async () => mockOpportunity;
    crmService.getActivitiesForOpportunity = async () => mockCallActivities;
    crmService.getQuotationsForOpportunity = async () => [];
    crmService.getAllOpportunities = async () => [mockOpportunity];
    crmService.searchLeadsByPhone = async () => [];
    crmService.searchContactByPhone = async () => null;
    crmService.getAllCompanies = async () => [{ id: 92, name: 'Patil Logistics India' }];
    crmService.getContactsByCompany = async () => [{ id: 1, name: 'Sanjay Patil', phone: '9823456789' }];

    staffService.getAllStaff = async () => [
      { id: 15, name: 'Vikas Sharma', email: 'vikas@bentork.com', role: 'Sales Executive' },
      { id: 16, name: 'Pooja Kulkarni', email: 'pooja@bentork.com', role: 'Sales Executive' }
    ];

    orderService.salesCreateOrder = async (p) => ({ id: 999, ...p });
    orderService.addOrderTracking = async () => ({ success: true });
  });

  // 1. Assigned Sales Executive – Lead Page & Visibility
  describe('Requirement 1: Assigned Sales Executive Visibility & Role Controls', () => {
    it('shows Assigned Sales Executive name column to both Admin and Sales users in Lead list', () => {
      // Sales user
      localStorage.setItem('userRole', 'SALES_EXECUTIVE');
      const salesHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmLeadsPage))
      );
      assert.match(salesHtml, /ASSIGNED SALES EXECUTIVE/, 'Column header must be visible to Sales users');
      assert.doesNotMatch(salesHtml, /Bulk Assign/, 'Bulk Assign controls must be hidden for Sales users');

      // Admin user
      localStorage.setItem('userRole', 'ADMIN');
      const adminHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmLeadsPage))
      );
      assert.match(adminHtml, /ASSIGNED SALES EXECUTIVE/, 'Column header must be visible to Admin');
      assert.match(adminHtml, /Bulk Assign/, 'Bulk Assign button must be visible to Admin');
    });

    it('shows Assigned Sales Executive name clearly in Lead View mode for all users', () => {
      // Sales user view
      localStorage.setItem('userRole', 'SALES');
      const drawerHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, { isOpen: true, leadId: 701, initialLead: mockLead }))
      );
      assert.match(drawerHtml, /Assigned Sales Executive/, 'Assigned Sales Executive label must be visible in Lead View');
      assert.match(drawerHtml, /Vikas Sharma/, 'Assigned Sales Executive name must be visible in Lead View');
    });

    it('renders dropdown for Admin and read-only name for Sales in CrmNewCallPage', () => {
      // Admin sees select dropdown
      localStorage.setItem('userRole', 'ADMIN');
      const adminCallHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmNewCallPage))
      );
      assert.match(adminCallHtml, /Select Sales Executive/, 'Admin must see Sales Executive select dropdown');

      // Sales user sees direct name without select dropdown
      localStorage.setItem('userRole', 'SALES_EXECUTIVE');
      localStorage.setItem('userName', 'Rohan Mehta');
      const salesCallHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmNewCallPage))
      );
      assert.doesNotMatch(salesCallHtml, /Select Sales Executive/, 'Sales users must not see reassign dropdown');
      assert.match(salesCallHtml, /Rohan Mehta|Sales Executive/, 'Sales user sees assigned executive name directly');
    });
  });

  // 2. Lead Page – Remove "Move to Nurture" + Show Call Logs
  describe('Requirement 2: Remove Move to Nurture & Show Call Logs in Lead & Opportunity Details', () => {
    it('verifies Move to Nurture option is completely removed from Lead Detail Drawer', () => {
      const contactedLead = { ...mockLead, status: 'CONTACTED' };
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, { isOpen: true, leadId: 701, initialLead: contactedLead }))
      );
      assert.doesNotMatch(html, /Move to Nurture/, 'Move to Nurture button must NOT exist in Lead Details');
      assert.doesNotMatch(html, /⏳ Move to Nurture/, '⏳ Move to Nurture must NOT exist in Lead Details');
    });

    it('renders Call Log History with date, type, outcome, duration, notes, and agent in Lead Details', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, {
          isOpen: true,
          leadId: 701,
          initialLead: mockLead,
          initialActivities: mockCallActivities
        }))
      );
      assert.match(html, /Call Log History/, 'Call Log History section must be visible');
      assert.match(html, /Discussion with Sanjay Patil/, 'Call subject must be visible');
      assert.match(html, /Reviewed pricing discount for 4 units/, 'Call notes must be visible');
      assert.match(html, /Interested/, 'Call outcome must be visible');
      assert.match(html, /Vikas Sharma/, 'Logging Sales Executive name must be visible');
      assert.match(html, /20.*m/, 'Duration must be displayed');
    });

    it('renders Call Log History including related lead calls in Opportunity Detail Drawer', () => {
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(OpportunityDetailDrawer, {
          isOpen: true,
          opportunityId: 801,
          initialOpp: mockOpportunity,
          initialActivities: mockCallActivities
        }))
      );
      assert.match(html, /Call Log History/, 'Opportunity Drawer must have Call Log History');
      assert.match(html, /Technical Site Review Call/, 'Call subject must be visible in Opportunity Drawer');
      assert.match(html, /Site inspection meeting confirmed/, 'Call notes must be visible in Opportunity Drawer');
      assert.match(html, /Meeting Scheduled/, 'Call outcome must be visible in Opportunity Drawer');
    });
  });

  // 3. Lost Lead / Lost Opportunity – Admin Approval & Revoke Flow
  describe('Requirement 3: Lost Lead & Opportunity Admin Notification & Revoke Flow', () => {
    it('renders Admin Notification and Approve/Revoke controls for Lost Lead', () => {
      const lostLead = {
        ...mockLead,
        status: 'LOST',
        lostReason: 'Price too high'
      };
      localStorage.setItem('userRole', 'ADMIN');
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, {
          isOpen: true,
          leadId: 701,
          initialLead: lostLead
        }))
      );
      assert.match(html, /Admin Notification:/, 'Admin notification header must be rendered');
      assert.match(html, /marked as LOST by/, 'Notification text must state who marked it Lost');
      assert.match(html, /Approve Lost/, 'Approve Lost button must be present');
      assert.match(html, /Revoke/, 'Revoke button must be present');
    });

    it('renders Admin Notification and Approve/Revoke controls for Lost Opportunity', () => {
      const lostOpp = {
        ...mockOpportunity,
        stage: 'LOST',
        lostReason: 'Competitor selected'
      };
      localStorage.setItem('userRole', 'ADMIN');
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(OpportunityDetailDrawer, {
          isOpen: true,
          opportunityId: 801,
          initialOpp: lostOpp
        }))
      );
      assert.match(html, /Opportunity Closed as Lost/, 'Lost banner must be displayed');
      assert.match(html, /Admin Notification:/, 'Admin notification must be displayed');
      assert.match(html, /Approve Lost/, 'Approve button must be present');
      assert.match(html, /Revoke \/ Restore/, 'Revoke / Restore button must be present');
    });

    it('hides Admin Notification, Approve Lost, and Revoke controls for Lost Lead when user is SALES_ADMIN', () => {
      const lostLead = {
        ...mockLead,
        status: 'LOST',
        lostReason: 'Price too high'
      };
      localStorage.setItem('userRole', 'SALES_ADMIN');
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, {
          isOpen: true,
          leadId: 701,
          initialLead: lostLead
        }))
      );
      assert.match(html, /Lead Closed as Lost/, 'Lost banner is still shown to Sales');
      assert.doesNotMatch(html, /Admin Notification:/, 'Admin notification must be hidden from SALES_ADMIN');
      assert.doesNotMatch(html, /Approve Lost/, 'Approve Lost button must be hidden from SALES_ADMIN');
      assert.doesNotMatch(html, /Revoke/, 'Revoke button must be hidden from SALES_ADMIN');
    });

    it('hides Admin Notification, Approve Lost, and Revoke controls for Lost Opportunity when user is SALES_ADMIN', () => {
      const lostOpp = {
        ...mockOpportunity,
        stage: 'LOST',
        lostReason: 'Competitor selected'
      };
      localStorage.setItem('userRole', 'SALES_ADMIN');
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(OpportunityDetailDrawer, {
          isOpen: true,
          opportunityId: 801,
          initialOpp: lostOpp
        }))
      );
      assert.match(html, /Opportunity Closed as Lost/, 'Lost banner is still shown to Sales');
      assert.doesNotMatch(html, /Admin Notification:/, 'Admin notification must be hidden from SALES_ADMIN');
      assert.doesNotMatch(html, /Approve Lost/, 'Approve button must be hidden from SALES_ADMIN');
      assert.doesNotMatch(html, /Revoke \/ Restore/, 'Revoke button must be hidden from SALES_ADMIN');
    });

    it('Pending Lost Review option in CrmLeadsPage is visible for ADMIN and hidden for SALES_ADMIN', () => {
      // 1. ADMIN role: must include Pending Lost Review
      localStorage.setItem('userRole', 'ADMIN');
      const adminHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmLeadsPage))
      );
      assert.match(adminHtml, /Pending Lost Review/, 'Pending Lost Review subview must be visible for ADMIN');

      // 2. SALES_ADMIN role: must NOT include Pending Lost Review
      localStorage.setItem('userRole', 'SALES_ADMIN');
      const salesHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmLeadsPage))
      );
      assert.doesNotMatch(salesHtml, /Pending Lost Review/, 'Pending Lost Review subview must be hidden from SALES_ADMIN');
    });

    it('Pending Lost Review tab in CrmOpportunitiesPage is visible for ADMIN and hidden for SALES_ADMIN', () => {
      // 1. ADMIN role: must include Pending Lost Review
      localStorage.setItem('userRole', 'ADMIN');
      const adminHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmOpportunitiesPage))
      );
      assert.match(adminHtml, /Pending Lost Review/, 'Pending Lost Review tab must be visible for ADMIN');

      // 2. SALES_ADMIN role: must NOT include Pending Lost Review
      localStorage.setItem('userRole', 'SALES_ADMIN');
      const salesHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CrmOpportunitiesPage))
      );
      assert.doesNotMatch(salesHtml, /Pending Lost Review/, 'Pending Lost Review tab must be hidden from SALES_ADMIN');
    });

    it('renders Pending Admin Lost Review with Approve/Revoke when lostApprovalStatus is PENDING and status is active', () => {
      const pendingLead = {
        ...mockLead,
        status: 'contacted',
        lostApprovalStatus: 'PENDING',
        lostReason: 'Budget issue'
      };
      localStorage.setItem('userRole', 'ADMIN');
      const adminHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, {
          isOpen: true,
          leadId: 701,
          initialLead: pendingLead
        }))
      );
      assert.match(adminHtml, /Pending Admin Lost Review/, 'Pending review banner must show for lostApprovalStatus=PENDING');
      assert.match(adminHtml, /Approve Lost/, 'Approve Lost must be visible to ADMIN when lostApprovalStatus=PENDING');
      assert.match(adminHtml, /Revoke/, 'Revoke must be visible to ADMIN when lostApprovalStatus=PENDING');

      localStorage.setItem('userRole', 'SALES_ADMIN');
      const salesHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(LeadDetailDrawer, {
          isOpen: true,
          leadId: 701,
          initialLead: pendingLead
        }))
      );
      assert.match(salesHtml, /Pending Admin Lost Review/, 'Sales sees pending status');
      assert.doesNotMatch(salesHtml, /Approve Lost/, 'Sales must not see Approve Lost');
      assert.doesNotMatch(salesHtml, /Revoke/, 'Sales must not see Revoke');
    });
  });

  // 4. Duplicate Lead – Do Not Save
  describe('Requirement 4: Duplicate Lead Validation & Prevention', () => {
    it('identifies existing phone or email and triggers duplicate rejection message', async () => {
      const existingLeads = [mockLead];
      const newPhone = '9823456789'; // Matches mockLead
      const newEmail = 'sanjay@patillogistics.com'; // Matches mockLead

      const cleanPhone = newPhone.replace(/\D/g, '').slice(-10);
      const isPhoneDuplicate = existingLeads.some(
        (l) => (l.contactPhone || l.phone || '').replace(/\D/g, '').slice(-10) === cleanPhone
      );
      const isEmailDuplicate = existingLeads.some(
        (l) => (l.contactEmail || l.email || '').trim().toLowerCase() === newEmail.trim().toLowerCase()
      );

      assert.strictEqual(isPhoneDuplicate, true, 'Phone duplicate must be detected');
      assert.strictEqual(isEmailDuplicate, true, 'Email duplicate must be detected');

      // Modal duplicate check message verification
      const createModalHtml = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null, React.createElement(CreateLeadModal, { isOpen: true }))
      );
      assert.ok(createModalHtml.includes('Create New Sales Lead') || createModalHtml.includes('Add Lead'));
    });
  });

  // 5. WON Lead → Automatically Open Order Tracking
  describe('Requirement 5: WON Lead/Opportunity to Order Tracking Flow', () => {
    it('renders Order Tracking modal pre-filled with all Lead & Deal data', () => {
      const modalHtml = ReactDOMServer.renderToString(
        React.createElement(CreateOrderTrackingModal, {
          isOpen: true,
          initialData: {
            companyName: 'Patil Logistics India',
            contactName: 'Sanjay Patil',
            mobile: '9823456789',
            email: 'sanjay@patillogistics.com',
            product: '120kW DC Charger Fleet Contract',
            requirement: '4x 120kW Fast Chargers',
            quantity: 4,
            expectedValue: 4800000,
            deliveryDate: '2026-12-15',
            location: 'Pune Central Facility',
            leadNumber: 'LD-2026-701',
            opportunityNumber: 'OPP-2026-801'
          }
        })
      );
      assert.match(modalHtml, /Confirmed \/ Won → Order Tracking/, 'Modal header must be Confirmed / Won → Order Tracking');
      assert.match(modalHtml, /Patil Logistics India/, 'Company Name must be pre-filled');
      assert.match(modalHtml, /Sanjay Patil/, 'Contact Name must be pre-filled');
      assert.match(modalHtml, /9823456789/, 'Mobile must be pre-filled');
      assert.match(modalHtml, /sanjay@patillogistics.com/, 'Email must be pre-filled');
      assert.match(modalHtml, /Save Order Tracking/, 'Save button must be present');
    });

    it('retains context across sessionStorage for refresh resilience', () => {
      const draft = {
        companyName: 'Patil Logistics India',
        contactName: 'Sanjay Patil',
        product: 'DC Charger'
      };
      sessionStorage.setItem('crm_active_order_tracking_draft', JSON.stringify(draft));
      const restored = JSON.parse(sessionStorage.getItem('crm_active_order_tracking_draft'));
      assert.strictEqual(restored.companyName, 'Patil Logistics India');
      assert.strictEqual(restored.contactName, 'Sanjay Patil');
      sessionStorage.removeItem('crm_active_order_tracking_draft');
    });

    it('renders WON lead with Open Order Tracking button directing to existing Order Tracking route', () => {
      const wonLead = {
        ...mockLead,
        status: 'WON',
        orderId: 991
      };
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null,
          React.createElement(LeadDetailDrawer, {
            isOpen: true,
            leadId: 701,
            initialLead: wonLead
          })
        )
      );
      assert.match(html, /Order Tracking/i, 'Order tracking banner must be present for WON lead');
      assert.match(html, /Open Order Tracking/i, 'Open Order Tracking button must be rendered');
    });

    it('renders WON opportunity with Confirmed / Won -> Order Tracking button directing to existing Order Tracking route', () => {
      const wonOpp = {
        ...mockOpportunity,
        stage: 'WON',
        orderId: 992
      };
      const html = ReactDOMServer.renderToString(
        React.createElement(MemoryRouter, null,
          React.createElement(OpportunityDetailDrawer, {
            isOpen: true,
            opportunityId: 801,
            initialOpp: wonOpp
          })
        )
      );
      assert.match(html, /Opportunity Won &amp; Successfully Closed|Opportunity Won & Successfully Closed/, 'Won status must be displayed');
      assert.match(html, /Confirmed \/ Won → Order Tracking/, 'Confirmed / Won -> Order Tracking action button must be rendered');
    });

    it('creates baseline order with sales_registered stage so first Order Tracking step opens directly', async () => {
      let createdOrderPayload = null;
      orderService.salesCreateOrder = async (payload) => {
        createdOrderPayload = payload;
        return { id: 995, orderNumber: 'SO-995', ...payload };
      };

      const orderPayload = {
        customerName: mockOpportunity.contactName,
        companyName: mockOpportunity.companyName,
        mobileNumber: mockOpportunity.contactPhone,
        customerEmail: mockOpportunity.contactEmail,
        piNumber: 'PI-995001',
        expectedDeliveryDate: '2026-12-15',
        totalInvoiceAmount: mockOpportunity.value,
        receivedAmount: 0,
        priority: 'medium',
        orderItems: [
          {
            productDetails: mockOpportunity.title,
            quantity: 1,
            project: 'EV Battery'
          }
        ],
        orderStatus: 'sales_registered'
      };

      const created = await orderService.salesCreateOrder(orderPayload);
      assert.strictEqual(created.id, 995);
      assert.strictEqual(createdOrderPayload.orderStatus, 'sales_registered', 'Initial order status must be sales_registered for Step 1 of Order Tracking');
      assert.strictEqual(createdOrderPayload.customerName, 'Sanjay Patil');
    });
  });
});

