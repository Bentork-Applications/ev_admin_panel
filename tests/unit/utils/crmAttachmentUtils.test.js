import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  formatFileSize,
  getAttachmentCategory,
  validateAttachmentFile,
  serializeMessageWithAttachments,
  parseMessageAndAttachments,
  MAX_FILE_SIZE_BYTES
} from '../../../src/utils/crmAttachmentUtils.js';

describe('crmAttachmentUtils - Attachment Serialization & File Validation', () => {
  describe('formatFileSize', () => {
    it('returns "0 B" for 0 or falsy inputs', () => {
      assert.strictEqual(formatFileSize(0), '0 B');
      assert.strictEqual(formatFileSize(null), '0 B');
      assert.strictEqual(formatFileSize(undefined), '0 B');
      assert.strictEqual(formatFileSize('not-a-number'), '0 B');
    });

    it('formats bytes, kilobytes, and megabytes correctly', () => {
      assert.strictEqual(formatFileSize(500), '500 B');
      assert.strictEqual(formatFileSize(1024), '1 KB');
      assert.strictEqual(formatFileSize(1024 * 1024 * 2.5), '2.5 MB');
    });
  });

  describe('getAttachmentCategory', () => {
    it('categorizes images based on extension and mime type', () => {
      assert.strictEqual(getAttachmentCategory('photo.jpg', 'image/jpeg'), 'image');
      assert.strictEqual(getAttachmentCategory('pic.PNG', ''), 'image');
      assert.strictEqual(getAttachmentCategory('sample.webp', ''), 'image');
    });

    it('categorizes PDFs', () => {
      assert.strictEqual(getAttachmentCategory('brochure.pdf', 'application/pdf'), 'pdf');
      assert.strictEqual(getAttachmentCategory('spec.PDF', ''), 'pdf');
    });

    it('categorizes documents (doc, xls, csv, txt)', () => {
      assert.strictEqual(getAttachmentCategory('data.xlsx', ''), 'document');
      assert.strictEqual(getAttachmentCategory('leads.csv', 'text/csv'), 'document');
      assert.strictEqual(getAttachmentCategory('contract.docx', ''), 'document');
      assert.strictEqual(getAttachmentCategory('notes.txt', ''), 'document');
    });

    it('categorizes videos', () => {
      assert.strictEqual(getAttachmentCategory('demo.mp4', 'video/mp4'), 'video');
      assert.strictEqual(getAttachmentCategory('recording.webm', ''), 'video');
    });

    it('returns "other" for unsupported file types', () => {
      assert.strictEqual(getAttachmentCategory('script.exe', 'application/x-msdownload'), 'other');
      assert.strictEqual(getAttachmentCategory('archive.zip', ''), 'other');
    });
  });

  describe('validateAttachmentFile', () => {
    it('returns invalid if file is missing', () => {
      const res = validateAttachmentFile(null);
      assert.strictEqual(res.valid, false);
      assert.ok(res.error.includes('No file provided'));
    });

    it('returns invalid if file exceeds 15 MB limit', () => {
      const oversized = { name: 'huge.pdf', size: MAX_FILE_SIZE_BYTES + 1024, type: 'application/pdf' };
      const res = validateAttachmentFile(oversized);
      assert.strictEqual(res.valid, false);
      assert.ok(res.error.includes('exceeds the maximum allowed size'));
    });

    it('returns invalid for unsupported file extension', () => {
      const badFile = { name: 'virus.exe', size: 1024, type: 'application/octet-stream' };
      const res = validateAttachmentFile(badFile);
      assert.strictEqual(res.valid, false);
      assert.ok(res.error.includes('unsupported format'));
    });

    it('returns valid for allowed file formats within size limit', () => {
      const validPdf = { name: 'datasheet.pdf', size: 1024 * 500, type: 'application/pdf' };
      const res = validateAttachmentFile(validPdf);
      assert.strictEqual(res.valid, true);
      assert.strictEqual(res.category, 'pdf');
    });
  });

  describe('serializeMessageWithAttachments & parseMessageAndAttachments', () => {
    it('returns clean base message without attachments metadata if attachments array is empty', () => {
      const msg = 'Follow-up regarding quotation';
      const serialized = serializeMessageWithAttachments(msg, []);
      assert.strictEqual(serialized, msg);

      const parsed = parseMessageAndAttachments(serialized);
      assert.strictEqual(parsed.cleanText, msg);
      assert.deepStrictEqual(parsed.attachments, []);
    });

    it('serializes and round-trip parses message text and attachment metadata', () => {
      const originalText = 'Dear Sir, please find attached brochure and technical specifications.';
      const attachments = [
        {
          id: 'att-1',
          name: 'ev_battery_brochure.pdf',
          type: 'application/pdf',
          size: 2048500,
          category: 'pdf'
        },
        {
          id: 'att-2',
          name: 'battery_dimensions.png',
          type: 'image/png',
          size: 450200,
          category: 'image'
        }
      ];

      const serialized = serializeMessageWithAttachments(originalText, attachments);
      assert.ok(serialized.includes('[ATTACHMENTS_METADATA:'));
      assert.ok(serialized.includes('📎 Attachments (2):'));

      const parsed = parseMessageAndAttachments(serialized);
      assert.strictEqual(parsed.cleanText, originalText);
      assert.strictEqual(parsed.attachments.length, 2);
      assert.strictEqual(parsed.attachments[0].name, 'ev_battery_brochure.pdf');
      assert.strictEqual(parsed.attachments[1].name, 'battery_dimensions.png');
    });

    it('safely handles non-string or corrupted raw notes in parseMessageAndAttachments', () => {
      assert.deepStrictEqual(parseMessageAndAttachments(null), { cleanText: '', attachments: [] });
      assert.deepStrictEqual(parseMessageAndAttachments(''), { cleanText: '', attachments: [] });
      assert.deepStrictEqual(parseMessageAndAttachments('[ATTACHMENTS_METADATA: [invalid_json]]'), {
        cleanText: '',
        attachments: []
      });
      const unbracketed = parseMessageAndAttachments('[ATTACHMENTS_METADATA: invalid_json]');
      assert.strictEqual(unbracketed.cleanText, '[ATTACHMENTS_METADATA: invalid_json]');
      assert.deepStrictEqual(unbracketed.attachments, []);
    });
  });
});
