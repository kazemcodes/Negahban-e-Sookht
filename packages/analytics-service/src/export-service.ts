// Export Service - Generate CSV and PDF reports
import { ReportData } from './analytics-repository';
import PDFDocument from 'pdfkit';

export class ExportService {
  /**
   * Generate CSV export from report data
   */
  generateCSV(reportData: ReportData): string {
    const lines: string[] = [];

    // Header
    lines.push('FuelShield Analytics Report');
    lines.push(`Period: ${reportData.period.startDate} to ${reportData.period.endDate}`);
    lines.push('');

    // Statistics section
    lines.push('Overall Statistics');
    lines.push('Metric,Value');
    lines.push(`Total Detections,${reportData.statistics.totalDetections}`);
    lines.push(`Blacklist Matches,${reportData.statistics.blacklistMatches}`);
    lines.push(`Pump Blocks,${reportData.statistics.pumpBlocks}`);
    lines.push(`Manual Incidents,${reportData.statistics.manualIncidents}`);
    lines.push(`False Positives,${reportData.statistics.falsePositives}`);
    lines.push('');

    // Top flagged plates section
    lines.push('Top Flagged Plates');
    lines.push('Plate Number,Count');
    reportData.topFlaggedPlates.forEach((plate) => {
      lines.push(`${plate.plateNumber},${plate.count}`);
    });
    lines.push('');

    // Station breakdown section
    lines.push('Station Breakdown');
    lines.push('Station ID,Station Name,Detections,Blocks');
    reportData.stationBreakdown.forEach((station) => {
      lines.push(
        `${station.stationId},${station.stationName},${station.detections},${station.blocks}`
      );
    });

    return lines.join('\n');
  }

  /**
   * Generate PDF export from report data
   * Returns a PDFDocument stream
   */
  generatePDF(reportData: ReportData): PDFKit.PDFDocument {
    const doc = new PDFDocument({ margin: 50 });
    
    // Title
    doc.fontSize(20).font('Helvetica-Bold').text('FuelShield Analytics Report', { align: 'center' });
    doc.moveDown();
    
    // Period
    doc.fontSize(12).font('Helvetica').text(
      `Period: ${reportData.period.startDate} to ${reportData.period.endDate}`,
      { align: 'center' }
    );
    doc.moveDown(2);
    
    // Overall Statistics Section
    doc.fontSize(16).font('Helvetica-Bold').text('Overall Statistics');
    doc.moveDown(0.5);
    
    const stats = [
      ['Total Detections', reportData.statistics.totalDetections],
      ['Blacklist Matches', reportData.statistics.blacklistMatches],
      ['Pump Blocks', reportData.statistics.pumpBlocks],
      ['Manual Incidents', reportData.statistics.manualIncidents],
      ['False Positives', reportData.statistics.falsePositives],
    ];
    
    doc.fontSize(11).font('Helvetica');
    stats.forEach(([label, value]) => {
      doc.text(`${label}: `, { continued: true, width: 200 })
         .font('Helvetica-Bold').text(value.toString());
      doc.font('Helvetica');
    });
    doc.moveDown(2);
    
    // Top Flagged Plates Section
    doc.fontSize(16).font('Helvetica-Bold').text('Top Flagged Plates');
    doc.moveDown(0.5);
    
    if (reportData.topFlaggedPlates.length > 0) {
      // Table headers
      const tableTop = doc.y;
      const col1X = 50;
      const col2X = 300;
      
      doc.fontSize(11).font('Helvetica-Bold');
      doc.text('Plate Number', col1X, tableTop, { width: 200 });
      doc.text('Count', col2X, tableTop, { width: 100 });
      doc.moveDown(0.5);
      
      // Draw line under headers
      doc.moveTo(col1X, doc.y).lineTo(500, doc.y).stroke();
      doc.moveDown(0.3);
      
      // Table rows
      doc.font('Helvetica');
      reportData.topFlaggedPlates.forEach((plate) => {
        const rowY = doc.y;
        doc.text(plate.plateNumber, col1X, rowY, { width: 200 });
        doc.text(plate.count.toString(), col2X, rowY, { width: 100 });
        doc.moveDown(0.5);
      });
    } else {
      doc.fontSize(11).font('Helvetica-Oblique').text('No flagged plates in this period');
    }
    doc.moveDown(2);
    
    // Station Breakdown Section
    doc.fontSize(16).font('Helvetica-Bold').text('Station Breakdown');
    doc.moveDown(0.5);
    
    if (reportData.stationBreakdown.length > 0) {
      // Table headers
      const tableTop = doc.y;
      const col1X = 50;
      const col2X = 250;
      const col3X = 380;
      
      doc.fontSize(11).font('Helvetica-Bold');
      doc.text('Station Name', col1X, tableTop, { width: 180 });
      doc.text('Detections', col2X, tableTop, { width: 100 });
      doc.text('Blocks', col3X, tableTop, { width: 100 });
      doc.moveDown(0.5);
      
      // Draw line under headers
      doc.moveTo(col1X, doc.y).lineTo(500, doc.y).stroke();
      doc.moveDown(0.3);
      
      // Table rows
      doc.font('Helvetica');
      reportData.stationBreakdown.forEach((station) => {
        const rowY = doc.y;
        doc.text(station.stationName, col1X, rowY, { width: 180 });
        doc.text(station.detections.toString(), col2X, rowY, { width: 100 });
        doc.text(station.blocks.toString(), col3X, rowY, { width: 100 });
        doc.moveDown(0.5);
      });
    } else {
      doc.fontSize(11).font('Helvetica-Oblique').text('No station data available');
    }
    
    // Footer
    doc.moveDown(2);
    doc.fontSize(9).font('Helvetica-Oblique').text(
      `Generated on ${new Date().toISOString()}`,
      { align: 'center' }
    );
    
    // Finalize the PDF
    doc.end();
    
    return doc;
  }

  /**
   * Generate CSV for incident timeline
   */
  generateTimelineCSV(incidents: any[]): string {
    const lines: string[] = [];

    // Header
    lines.push('Incident Timeline Export');
    lines.push('');

    // Column headers
    lines.push(
      'Timestamp,Plate Number,Confidence,Station,Camera,Priority,Status,Blacklist Match'
    );

    // Data rows
    incidents.forEach((incident) => {
      lines.push(
        [
          incident.timestamp,
          incident.plateNumber,
          incident.confidence,
          incident.stationName || incident.stationId,
          incident.cameraName || incident.cameraId,
          incident.priority,
          incident.status,
          incident.blacklistMatch ? 'Yes' : 'No',
        ].join(',')
      );
    });

    return lines.join('\n');
  }

  /**
   * Generate CSV for station statistics
   */
  generateStationStatsCSV(stations: any[]): string {
    const lines: string[] = [];

    // Header
    lines.push('Station Statistics Export');
    lines.push('');

    // Column headers
    lines.push('Station ID,Station Name,Total Detections,Pump Blocks,Blacklist Matches');

    // Data rows
    stations.forEach((station) => {
      lines.push(
        [
          station.stationId,
          station.stationName,
          station.detections,
          station.blocks,
          station.blacklistMatches || 0,
        ].join(',')
      );
    });

    return lines.join('\n');
  }

}
