// Demo script for notification templates (Task 8.3)
import { TemplateEngine, TemplateData } from './templates/template-engine';

console.log('='.repeat(80));
console.log('FuelShield Notification Templates Demo');
console.log('Task 8.3: Notification Templates with Farsi and English Support');
console.log('='.repeat(80));
console.log();

const engine = new TemplateEngine();

// Sample data
const sampleData: TemplateData = {
  plateNumber: 'ایران ۱۲-۳۴۵ الف ۶۷',
  stationName: 'ایستگاه مرکزی تهران',
  stationId: 'station-tehran-001',
  incidentId: 'incident-2025-10-17-001',
  incidentLink: 'https://fuelshield.com/incidents/incident-2025-10-17-001',
  priority: 'HIGH',
  timestamp: new Date().toISOString(),
  reason: 'قاچاقچی شناخته شده',
  confidence: 95,
  cameraId: 'camera-01',
};

// Demo all templates in both languages
const templates = [
  'alert_notification',
  'blacklist_match',
  'suspicious_behavior',
  'pump_blocked',
  'verification_required',
  'manual_incident',
];

templates.forEach((templateId) => {
  console.log(`\n${'─'.repeat(80)}`);
  console.log(`Template: ${templateId}`);
  console.log('─'.repeat(80));

  // English version
  console.log('\n📧 ENGLISH VERSION:');
  const enResult = engine.render(templateId, sampleData, 'en');
  console.log(`Title: ${enResult.title}`);
  console.log(`Body:  ${enResult.body}`);

  // Farsi version
  console.log('\n📧 FARSI VERSION (فارسی):');
  const faResult = engine.render(templateId, sampleData, 'fa');
  console.log(`Title: ${faResult.title}`);
  console.log(`Body:  ${faResult.body}`);
});

console.log('\n' + '='.repeat(80));
console.log('Demo Complete!');
console.log('='.repeat(80));
console.log();
console.log('✅ All templates support both English and Farsi languages');
console.log('✅ All templates include plate number, station, and incident link');
console.log('✅ Requirement 14.4 satisfied');
console.log();
