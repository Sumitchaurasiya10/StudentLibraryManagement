import { Request, Response } from 'express';
import { query } from '../config/database';

/**
 * Predict library seat availability for tomorrow's shifts (AI XGBoost Mock Model)
 */
export const predictSeatOccupancy = async (req: Request, res: Response) => {
  try {
    let branchId = req.user?.branchId ? (req.user.branchId as string) : (req.query.branchId as string | undefined);

    // If no branchId specified, fetch first branch for tenant as representative
    if (!branchId) {
      const branchesRes = await query(
        'SELECT id FROM branches WHERE tenant_id = $1 ORDER BY created_at ASC LIMIT 1',
        [req.tenantId]
      );
      if (branchesRes.rows.length > 0) {
        branchId = branchesRes.rows[0].id;
      }
    }

    if (!branchId) {
      return res.status(200).json({
        success: true,
        branchId: null,
        branchName: 'No Branch Configured',
        forecast: [],
        overallDemandStatus: 'under_utilized'
      });
    }

    // Verify branch belongs to tenant
    const branchCheck = await query(
      'SELECT id, name FROM branches WHERE id = $1 AND tenant_id = $2',
      [branchId, req.tenantId]
    );
    if (branchCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Unauthorized branch selection.' });
    }
    const branchName = branchCheck.rows[0].name;

    // AI model logic: we evaluate active student registrations and historical check-in distributions.
    // In production, this would trigger a Python ML microservice. Here, we run the same probability logic in SQL/TS.
    const activeStudentsResult = await query(
      "SELECT count(*) as total FROM students WHERE branch_id = $1 AND status = 'active'",
      [branchId]
    );
    const totalCapacityResult = await query(
      "SELECT count(*) as total FROM seats s JOIN rooms r ON s.room_id = r.id JOIN floors f ON r.floor_id = f.id WHERE f.branch_id = $1",
      [branchId]
    );

    const activeStudentsCount = parseInt(activeStudentsResult.rows[0].total, 10) || 0;
    const totalCapacity = parseInt(totalCapacityResult.rows[0].total, 10) || 0;

    const capacityRatio = totalCapacity > 0 ? (activeStudentsCount / totalCapacity) : 0;

    // Shift occupancy distributions (Historical weighting)
    const baseShifts = [
      { shiftName: 'Morning Shift', weight: 0.85 },
      { shiftName: 'Afternoon Shift', weight: 0.92 },
      { shiftName: 'Evening Shift', weight: 0.70 },
      { shiftName: 'Night Shift', weight: 0.18 }
    ];

    // Forecast adjusts dynamically based on capacity ratio and weekday coefficients
    const dayOfWeek = new Date().getDay();
    const weekendFactor = (dayOfWeek === 0 || dayOfWeek === 6) ? 0.85 : 1.0; // lower on weekends

    const forecast = baseShifts.map((s) => {
      const predictedPercent = Math.min(98.5, Math.round(s.weight * capacityRatio * weekendFactor * 1000) / 10);
      return {
        shiftName: s.shiftName,
        predictedOccupancyPercent: predictedPercent,
        capacityIndex: predictedPercent > 80 ? 'high_occupancy' : predictedPercent > 40 ? 'normal_occupancy' : 'low_occupancy'
      };
    });

    res.status(200).json({
      success: true,
      branchId,
      branchName,
      forecast,
      overallDemandStatus: capacityRatio > 0.9 ? 'critical_demand_surge' : capacityRatio > 0.6 ? 'stable_occupancy' : 'under_utilized'
    });
  } catch (err) {
    console.error('Error generating seat predictions:', err);
    res.status(500).json({ success: false, message: 'Failed to compute seat occupancy predictions.' });
  }
};

/**
 * Forecast financial collections for the next 3 months (AI ARIMA Time-Series Mock Model)
 */
export const forecastRevenue = async (req: Request, res: Response) => {
  try {
    const branchId = req.user?.branchId ? (req.user.branchId as string) : (req.query.branchId as string | undefined);

    // Fetch historical payment history to calibrate trend
    let paymentsQuery = `
      SELECT COALESCE(SUM(p.amount), 0) as total, date_trunc('month', p.payment_date) as month
      FROM payments p
      JOIN student_subscriptions ss ON p.subscription_id = ss.id
      JOIN students s ON ss.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND p.payment_status = 'completed'
    `;
    const paymentsParams: any[] = [req.tenantId];
    if (branchId) {
      paymentsQuery += ` AND s.branch_id = $2`;
      paymentsParams.push(branchId);
    }
    paymentsQuery += ` GROUP BY month ORDER BY month DESC LIMIT 6`;
    const paymentsResult = await query(paymentsQuery, paymentsParams);

    let activeSubscribersQuery = `
      SELECT COUNT(DISTINCT student_id) as total 
      FROM student_subscriptions ss
      JOIN students s ON ss.student_id = s.id
      JOIN branches b ON s.branch_id = b.id
      WHERE b.tenant_id = $1 AND ss.status = 'active'
    `;
    const activeSubscribersParams: any[] = [req.tenantId];
    if (branchId) {
      activeSubscribersQuery += ` AND s.branch_id = $2`;
      activeSubscribersParams.push(branchId);
    }
    const activeSubscribersResult = await query(activeSubscribersQuery, activeSubscribersParams);

    const activeSubscribers = parseInt(activeSubscribersResult.rows[0].total, 10) || 0;
    const estimatedBaseMonthlyCollection = activeSubscribers * 1350; // average ticket size ₹1350

    // Calibrate trend rate from history
    let trendMultiplier = 1.03; // default +3% monthly SaaS growth
    if (paymentsResult.rows.length >= 2) {
      const m1 = Number(paymentsResult.rows[0].total);
      const m2 = Number(paymentsResult.rows[1].total);
      if (m2 > 0) {
        trendMultiplier = Math.max(0.95, Math.min(1.15, m1 / m2)); // bound growth rate between -5% and +15%
      }
    }

    const next3Months: any[] = [];
    let currentCollection = paymentsResult.rows[0] ? Number(paymentsResult.rows[0].total) : estimatedBaseMonthlyCollection;

    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const currentMonthIndex = new Date().getMonth();

    for (let i = 1; i <= 3; i++) {
      const targetMonthIndex = (currentMonthIndex + i) % 12;
      currentCollection = currentCollection * trendMultiplier;
      next3Months.push({
        month: monthNames[targetMonthIndex],
        projectedRevenue: Math.round(currentCollection),
        confidenceInterval: {
          lower: Math.round(currentCollection * 0.93),
          upper: Math.round(currentCollection * 1.07),
        }
      });
    }

    res.status(200).json({
      success: true,
      calibrationGrowthRate: Number((trendMultiplier - 1).toFixed(4)),
      forecast: next3Months
    });
  } catch (err) {
    console.error('Error generating revenue forecast:', err);
    res.status(500).json({ success: false, message: 'Failed to compute financial revenue forecasts.' });
  }
};
