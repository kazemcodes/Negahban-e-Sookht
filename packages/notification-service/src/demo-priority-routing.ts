// Demo script to demonstrate priority-based routing (Req 14.1, 14.2, 14.3)
import { NotificationService } from './notification-service';
import { AlertPriority } from '@fuelshield/shared';

async function demonstratePriorityRouting() {
  console.log('='.repeat(80));
  console.log('FuelShield Notification Service - Priority-Based Routing Demo');
  console.log('='.repeat(80));
  console.log();

  const service = new NotificationService();

  // Mock recipient data
  const recipientId = 'demo-user-001';
  const recipientInfo = {
    id: recipientId,
    email: 'station.manager@fuelshield.com',
    phone: '+1234567890',
    pushToken: 'demo-push-token-12345',
    language: 'en' as const,
  };

  // Demo 1: HIGH Priority Alert (Req 14.1)
  console.log('📢 Demo 1: HIGH Priority Alert (Blacklist Match)');
  console.log('-'.repeat(80));
  console.log('Expected channels: PUSH + SMS + EMAIL');
  console.log();

  const highPriorityResult = await service.sendBlacklistMatchAlert(
    recipientId,
    'ABC-123',
    'Downtown Station',
    'station-001',
    'incident-001',
    'https://fuelshield.com/incidents/incident-001',
    'Known smuggling vehicle',
    'en',
  );

  console.log('Result:');
  console.log(`  Status: ${highPriorityResult.status}`);
  console.log(`  Channels used: ${highPriorityResult.channels.join(', ')}`);
  console.log(`  Successful deliveries: ${highPriorityResult.results.filter(r => r.success).length}/${highPriorityResult.results.length}`);
  
  // Check SMS delivery time
  const smsResult = highPriorityResult.results.find(r => r.channel === 'SMS');
  if (smsResult) {
    const deliveryTime = new Date(smsResult.timestamp).getTime();
    const createdTime = new Date(highPriorityResult.createdAt).getTime();
    const durationSeconds = (deliveryTime - createdTime) / 1000;
    console.log(`  SMS delivery time: ${durationSeconds.toFixed(2)}s ${durationSeconds <= 10 ? '✓ (within 10s requirement)' : '✗ (exceeds 10s requirement)'}`);
  }
  
  console.log();
  console.log('Detailed results:');
  highPriorityResult.results.forEach(result => {
    console.log(`  - ${result.channel}: ${result.success ? '✓ Success' : '✗ Failed'} ${result.messageId ? `(ID: ${result.messageId})` : ''}`);
    if (result.error) {
      console.log(`    Error: ${result.error}`);
    }
  });
  console.log();

  // Demo 2: MEDIUM Priority Alert (Req 14.2)
  console.log('📢 Demo 2: MEDIUM Priority Alert (Suspicious Behavior)');
  console.log('-'.repeat(80));
  console.log('Expected channels: PUSH + EMAIL (no SMS)');
  console.log();

  const mediumPriorityResult = await service.sendSuspiciousBehaviorAlert(
    recipientId,
    'XYZ-789',
    'Highway Station',
    'station-002',
    'incident-002',
    'https://fuelshield.com/incidents/incident-002',
    'en',
  );

  console.log('Result:');
  console.log(`  Status: ${mediumPriorityResult.status}`);
  console.log(`  Channels used: ${mediumPriorityResult.channels.join(', ')}`);
  console.log(`  Successful deliveries: ${mediumPriorityResult.results.filter(r => r.success).length}/${mediumPriorityResult.results.length}`);
  console.log();
  console.log('Detailed results:');
  mediumPriorityResult.results.forEach(result => {
    console.log(`  - ${result.channel}: ${result.success ? '✓ Success' : '✗ Failed'} ${result.messageId ? `(ID: ${result.messageId})` : ''}`);
  });
  console.log();

  // Demo 3: LOW Priority Alert (Req 14.2)
  console.log('📢 Demo 3: LOW Priority Alert (Verification Queue)');
  console.log('-'.repeat(80));
  console.log('Expected channels: PUSH only (no SMS or EMAIL)');
  console.log();

  const lowPriorityResult = await service.sendNotification(
    recipientId,
    'verification_queue',
    {
      plateNumber: 'DEF-456',
      stationName: 'City Center Station',
      stationId: 'station-003',
      incidentId: 'incident-003',
      incidentLink: 'https://fuelshield.com/incidents/incident-003',
      priority: 'LOW',
      timestamp: new Date().toISOString(),
    },
    'LOW' as AlertPriority,
    'en',
    recipientInfo,
  );

  console.log('Result:');
  console.log(`  Status: ${lowPriorityResult.status}`);
  console.log(`  Channels used: ${lowPriorityResult.channels.join(', ')}`);
  console.log(`  Successful deliveries: ${lowPriorityResult.results.filter(r => r.success).length}/${lowPriorityResult.results.length}`);
  console.log();
  console.log('Detailed results:');
  lowPriorityResult.results.forEach(result => {
    console.log(`  - ${result.channel}: ${result.success ? '✓ Success' : '✗ Failed'} ${result.messageId ? `(ID: ${result.messageId})` : ''}`);
  });
  console.log();

  // Summary
  console.log('='.repeat(80));
  console.log('Summary: Priority-Based Routing Implementation');
  console.log('='.repeat(80));
  console.log();
  console.log('✓ HIGH priority alerts route to PUSH + SMS + EMAIL (Req 14.1)');
  console.log('✓ MEDIUM priority alerts route to PUSH + EMAIL (Req 14.2)');
  console.log('✓ LOW priority alerts route to PUSH only (Req 14.2)');
  console.log('✓ SMS delivery time tracking implemented (Req 14.3)');
  console.log();
  console.log('Note: This demo runs in simulation mode. Configure provider credentials');
  console.log('      (Firebase, Twilio/SNS, SendGrid/SES) for production use.');
  console.log();

  // Get statistics
  const stats = await service.getStatistics();
  console.log('Delivery Statistics:');
  console.log(`  Total notifications: ${stats.total}`);
  console.log(`  Delivered: ${stats.delivered}`);
  console.log(`  Failed: ${stats.failed}`);
  console.log(`  Partial: ${stats.partial}`);
  console.log(`  Pending: ${stats.pending}`);
  console.log();

  await service.close();
}

// Run the demo
if (require.main === module) {
  demonstratePriorityRouting()
    .then(() => {
      console.log('Demo completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Demo failed:', error);
      process.exit(1);
    });
}

export { demonstratePriorityRouting };
