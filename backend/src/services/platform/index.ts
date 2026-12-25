import type { Application, ApplicationOptions } from '../../app.js';
import type { MailTransport } from '../../integrations/email.js';
import type { ControlDatabase, PlatformConfig } from './config.js';
import { createDemoRequestService } from './demoRequests.js';
import { createOrgGateway } from './orgGateway.js';
import { createProvisioner } from './provisioner.js';

export { platformConfigFromEnv, type ControlDatabase, type PlatformConfig } from './config.js';

/** Everything above a single CRM: demo requests, creating organisations, and routing traffic to them. */
export function createPlatform(database: ControlDatabase, transport: MailTransport, config: PlatformConfig, createApplication: (options: ApplicationOptions) => Application) {
    const gateway = createOrgGateway(database, transport, config, createApplication);
    const provisioner = createProvisioner(database, transport, config, gateway.recheck);
    const demoRequests = createDemoRequestService(database, transport, config, provisioner);
    async function start() {
        await demoRequests.sendDue();
        await provisioner.resume().catch(error => console.error('Unfinished organisations could not be resumed:', error));
    }
    async function stop() { demoRequests.stop(); provisioner.stop(); await gateway.stop(); }
    return { demoRequests, provisioner, gateway, start, stop };
}
export type Platform = ReturnType<typeof createPlatform>;
