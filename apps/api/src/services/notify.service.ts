import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

// Setup SMTP mail configuration (configured with local fallback options)
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.ethereal.email',
  port: Number(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER || 'mock-user@ethereal.email',
    pass: process.env.SMTP_PASS || 'mock-password-123',
  },
});

export interface ReceiptDetails {
  invoiceNumber: string;
  studentName: string;
  studentIdCard: string;
  planName: string;
  amountPaid: number;
  dueAmount: number;
  paymentMode: string;
  endDate: string;
}

/**
 * Dispatch payment receipts automatically via SMTP Nodemailer
 */
export const sendPaymentReceiptEmail = async (toEmail: string, details: ReceiptDetails) => {
  const mailHTML = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #dcebe6; border-radius: 16px; padding: 24px; background-color: #ffffff;">
      <div style="text-align: center; border-bottom: 2px solid #168B89; padding-bottom: 16px;">
        <h2 style="color: #124F52; margin: 0;">StudyNest Study Centre</h2>
        <p style="color: #526A6D; font-size: 12px; margin: 4px 0 0 0;">Transaction Receipt & Invoice</p>
      </div>
      
      <div style="padding: 20px 0;">
        <p style="font-size: 14px; color: #172D35;">Dear <strong>${details.studentName}</strong>,</p>
        <p style="font-size: 14px; color: #172D35; line-height: 1.5;">We have successfully received your payment for your StudyNest study desk membership. Details of your active plan are listed below:</p>
        
        <table style="width: 100%; font-size: 13px; border-collapse: collapse; margin-top: 16px;">
          <tr style="background-color: #f2f9f6; border-bottom: 1px solid #e7f5f1;">
            <td style="padding: 8px; font-weight: bold; color: #526A6D;">Invoice Number</td>
            <td style="padding: 8px; text-align: right; font-weight: bold; color: #172D35;">${details.invoiceNumber}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e7f5f1;">
            <td style="padding: 8px; font-weight: bold; color: #526A6D;">Student ID Card</td>
            <td style="padding: 8px; text-align: right; color: #172D35;">${details.studentIdCard}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e7f5f1;">
            <td style="padding: 8px; font-weight: bold; color: #526A6D;">Membership Plan</td>
            <td style="padding: 8px; text-align: right; color: #172D35;">${details.planName}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e7f5f1;">
            <td style="padding: 8px; font-weight: bold; color: #526A6D;">Amount Paid</td>
            <td style="padding: 8px; text-align: right; font-weight: bold; color: #16a34a;">₹${details.amountPaid.toFixed(2)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e7f5f1;">
            <td style="padding: 8px; font-weight: bold; color: #526A6D;">Outstanding Dues</td>
            <td style="padding: 8px; text-align: right; font-weight: bold; color: #dc2626;">₹${details.dueAmount.toFixed(2)}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e7f5f1;">
            <td style="padding: 8px; font-weight: bold; color: #526A6D;">Payment Method</td>
            <td style="padding: 8px; text-align: right; text-transform: uppercase; color: #172D35;">${details.paymentMode}</td>
          </tr>
          <tr style="border-bottom: 2px solid #dcebe6; background-color: #e7f5f1;">
            <td style="padding: 8px; font-weight: bold; color: #124F52;">Expiration Date</td>
            <td style="padding: 8px; text-align: right; font-weight: bold; color: #124F52;">${details.endDate}</td>
          </tr>
        </table>
      </div>
      
      <div style="border-top: 1px solid #dcebe6; padding-top: 16px; text-align: center; font-size: 11px; color: #526A6D;">
        <p style="margin: 0;">Your Space. Your Focus. Your Success.</p>
        <p style="margin: 4px 0 0 0;">StudyNest Study Centre Administration</p>
      </div>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: '"StudyNest Study Centre" <no-reply@studynest.app>',
      to: toEmail,
      subject: `StudyNest Payment Receipt: ${details.invoiceNumber}`,
      html: mailHTML,
    });
    console.log(`[Notification Service] Receipt email sent successfully to ${toEmail}. Message ID: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error(`[Notification Service] Failed to send receipt email to ${toEmail}:`, error);
    // Suppress throwing in local dev
    if (process.env.NODE_ENV === 'production') {
      throw error;
    }
  }
};

/**
 * Dispatch expiry warnings automatically
 */
export const sendExpiryReminderEmail = async (toEmail: string, studentName: string, daysRemaining: number, expiryDate: string) => {
  const mailHTML = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #fef08a; border-radius: 16px; padding: 24px; background-color: #fefcf0;">
      <div style="text-align: center; border-bottom: 2px solid #eab308; padding-bottom: 16px;">
        <h2 style="color: #854d0e; margin: 0;">StudyNest Membership Renewal Reminder</h2>
        <p style="color: #713f12; font-size: 12px; margin: 4px 0 0 0;">StudyNest Study Centre Notifications</p>
      </div>
      
      <div style="padding: 20px 0; color: #451a03;">
        <p style="font-size: 14px;">Dear <strong>${studentName}</strong>,</p>
        <p style="font-size: 14px; line-height: 1.5;">This is an automated reminder that your study centre desk membership will expire in <strong>${daysRemaining} day(s)</strong> on <strong>${expiryDate}</strong>.</p>
        <p style="font-size: 14px; line-height: 1.5;">Please visit the admin desk or complete your renewal checkout online via the StudyNest portal to retain your reserved study seat.</p>
      </div>
      
      <div style="border-top: 1px solid #fef08a; padding-top: 16px; text-align: center; font-size: 11px; color: #854d0e;">
        <p style="margin: 0;">StudyNest Study Centre Administration • Your Space. Your Focus. Your Success.</p>
      </div>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: '"StudyNest Notifications" <no-reply@studynest.app>',
      to: toEmail,
      subject: `StudyNest Alert: Your Study Desk Membership expires in ${daysRemaining} day(s)`,
      html: mailHTML,
    });
    console.log(`[Notification Service] Expiry email sent successfully to ${toEmail}. Message ID: ${info.messageId}`);
    return info;
  } catch (error) {
    console.error(`[Notification Service] Failed to send expiry alert to ${toEmail}:`, error);
  }
};
