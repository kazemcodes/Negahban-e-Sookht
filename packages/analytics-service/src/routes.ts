// Analytics Service Routes
import { Router, Request, Response } from 'express';
import { AnalyticsRepository } from './analytics-repository';
import { TimelineRepository } from './timeline-repository';
import { MapViewRepository } from './map-repository';
import { ExportService } from './export-service';
import { DatabaseClient } from '@fuelshield/shared';
import {
  GenerateReportRequestSchema,
  GetTimelineQuerySchema,
  GetMapViewQuerySchema,
} from '@fuelshield/shared';

export function createAnalyticsRoutes(db: DatabaseClient): Router {
  const router = Router();
  const analyticsRepo = new AnalyticsRepository(db);
  const timelineRepo = new TimelineRepository(db);
  const mapRepo = new MapViewRepository(db);
  const exportService = new ExportService();

  /**
   * POST /api/v1/analytics/reports
   * Generate statistical report
   */
  router.post('/reports', async (req: Request, res: Response) => {
    try {
      const validation = GenerateReportRequestSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: validation.error.errors,
          },
        });
      }

      const { startDate, endDate, stationIds, reportType } = validation.data;

      // Generate the report
      const reportData = await analyticsRepo.generateReport(
        startDate,
        endDate,
        stationIds
      );

      // Get aggregation based on report type
      let aggregation: any[] = [];
      if (reportType === 'DAILY') {
        aggregation = await analyticsRepo.getDailyAggregation(
          startDate,
          endDate,
          stationIds
        );
      } else if (reportType === 'WEEKLY') {
        aggregation = await analyticsRepo.getWeeklyAggregation(
          startDate,
          endDate,
          stationIds
        );
      } else if (reportType === 'MONTHLY') {
        aggregation = await analyticsRepo.getMonthlyAggregation(
          startDate,
          endDate,
          stationIds
        );
      }

      return res.json({
        ...reportData,
        aggregation,
      });
    } catch (error) {
      console.error('Error generating report:', error);
      return res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to generate report',
        },
      });
    }
  });

  /**
   * GET /api/v1/analytics/timeline
   * Get incident timeline with filtering
   */
  router.get('/timeline', async (req: Request, res: Response) => {
    try {
      const queryParams = {
        startDate: req.query.startDate as string | undefined,
        endDate: req.query.endDate as string | undefined,
        plateNumber: req.query.plateNumber as string | undefined,
        cameraId: req.query.cameraId as string | undefined,
        stationId: req.query.stationId as string | undefined,
        page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 50,
      };

      const validation = GetTimelineQuerySchema.safeParse(queryParams);
      if (!validation.success) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid query parameters',
            details: validation.error.errors,
          },
        });
      }

      const result = await timelineRepo.getTimeline(validation.data);

      return res.json({
        data: result.incidents,
        pagination: {
          page: validation.data.page,
          limit: validation.data.limit,
          total: result.total,
          totalPages: Math.ceil(result.total / validation.data.limit),
        },
      });
    } catch (error) {
      console.error('Error fetching timeline:', error);
      return res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to fetch timeline',
        },
      });
    }
  });

  /**
   * GET /api/v1/analytics/map
   * Get map view with geospatial clustering
   */
  router.get('/map', async (req: Request, res: Response) => {
    try {
      const queryParams = {
        startDate: req.query.startDate as string | undefined,
        endDate: req.query.endDate as string | undefined,
        bounds: req.query.bounds
          ? JSON.parse(req.query.bounds as string)
          : undefined,
      };

      const validation = GetMapViewQuerySchema.safeParse(queryParams);
      if (!validation.success) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid query parameters',
            details: validation.error.errors,
          },
        });
      }

      const clusters = await mapRepo.getMapClusters(validation.data);

      return res.json({ clusters });
    } catch (error) {
      console.error('Error fetching map view:', error);
      return res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to fetch map view',
        },
      });
    }
  });

  /**
   * GET /api/v1/analytics/camera-stats/:cameraId
   * Get camera-specific statistics including false positive rate
   */
  router.get('/camera-stats/:cameraId', async (req: Request, res: Response) => {
    try {
      const { cameraId } = req.params;
      const days = req.query.days ? parseInt(req.query.days as string, 10) : 30;

      const stats = await timelineRepo.getCameraStats(cameraId, days);

      res.json(stats);
    } catch (error) {
      console.error('Error fetching camera stats:', error);
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to fetch camera statistics',
        },
      });
    }
  });

  /**
   * POST /api/v1/analytics/reports/export
   * Export report in CSV or PDF format
   */
  router.post('/reports/export', async (req: Request, res: Response) => {
    try {
      const validation = GenerateReportRequestSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: validation.error.errors,
          },
        });
      }

      const { startDate, endDate, stationIds, format } = validation.data;

      // Generate the report data
      const reportData = await analyticsRepo.generateReport(
        startDate,
        endDate,
        stationIds
      );

      if (format === 'CSV') {
        const csv = exportService.generateCSV(reportData);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="fuelshield-report-${startDate}-${endDate}.csv"`
        );
        return res.send(csv);
      } else if (format === 'PDF') {
        const pdfStream = exportService.generatePDF(reportData);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="fuelshield-report-${startDate}-${endDate}.pdf"`
        );
        pdfStream.pipe(res);
        return; // Stream will handle response completion
      } else {
        return res.json(reportData);
      }
    } catch (error) {
      console.error('Error exporting report:', error);
      return res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to export report',
        },
      });
    }
  });

  /**
   * GET /api/v1/analytics/timeline/export
   * Export timeline data as CSV
   */
  router.get('/timeline/export', async (req: Request, res: Response) => {
    try {
      const queryParams = {
        startDate: req.query.startDate as string | undefined,
        endDate: req.query.endDate as string | undefined,
        plateNumber: req.query.plateNumber as string | undefined,
        cameraId: req.query.cameraId as string | undefined,
        stationId: req.query.stationId as string | undefined,
        page: 1,
        limit: 10000, // Export all matching records
      };

      const validation = GetTimelineQuerySchema.safeParse(queryParams);
      if (!validation.success) {
        return res.status(400).json({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid query parameters',
            details: validation.error.errors,
          },
        });
      }

      const result = await timelineRepo.getTimeline(validation.data);
      const csv = exportService.generateTimelineCSV(result.incidents);

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="fuelshield-timeline-${Date.now()}.csv"`
      );
      return res.send(csv);
    } catch (error) {
      console.error('Error exporting timeline:', error);
      return res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Failed to export timeline',
        },
      });
    }
  });

  return router;
}
