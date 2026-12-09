/*******************************************************************************
 * Copyright (c) 2026 Obeo.
 * This program and the accompanying materials
 * are made available under the terms of the Eclipse Public License v2.0
 * which accompanies this distribution, and is available at
 * https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 *
 * Contributors:
 *     Obeo - initial API and implementation
 *******************************************************************************/
import { expect, test, type Page } from '@playwright/test';
import { PlaywrightDiagram } from '../../helpers/PlaywrightDiagram';
import { PlaywrightExplorer } from '../../helpers/PlaywrightExplorer';
import { PlaywrightProject } from '../../helpers/PlaywrightProject';
import { PlaywrightWorkbench } from '../../helpers/PlaywrightWorkbench';

test.use({ viewport: { width: 1920, height: 1080 } });

const projectName = 'Toy Catapult';
const operationalAnalysis = 'Operational Analysis';
const systemAnalysis = 'System Analysis';
const logicalArchitecture = 'Logical Architecture';
const physicalArchitecture = 'Physical Architecture';
const perspectives = [operationalAnalysis, systemAnalysis, logicalArchitecture, physicalArchitecture];
const functionNames = ['Store energy', 'Hold projectile', 'Release energy', 'Guide projectile'];
const logicalAllocations = [
  { component: 'Frame', function: 'Guide projectile' },
  { component: 'Arm', function: 'Store energy' },
  { component: 'Trigger', function: 'Release energy' },
  { component: 'Projectile Holder', function: 'Hold projectile' },
];
const physicalNodes = ['Base', 'Spring', 'Cup', 'Latch', 'Arm'];
const physicalBehaviors = [
  { behavior: 'Energy Storage', host: 'Spring', function: 'Store energy' },
  { behavior: 'Projectile Holding', host: 'Cup', function: 'Hold projectile' },
  { behavior: 'Release Control', host: 'Latch', function: 'Release energy' },
  { behavior: 'Projectile Guidance', host: 'Arm', function: 'Guide projectile' },
];
const physicalFunctionalExchanges = [
  { name: 'Stored energy', source: 'Store energy', target: 'Release energy' },
  { name: 'Released energy', source: 'Release energy', target: 'Guide projectile' },
  { name: 'Positioned projectile', source: 'Hold projectile', target: 'Guide projectile' },
];
const physicalComponentExchanges = [
  { name: 'Energy transfer', source: 'Energy Storage', target: 'Release Control' },
  { name: 'Launch transfer', source: 'Release Control', target: 'Projectile Guidance' },
  { name: 'Projectile positioning', source: 'Projectile Holding', target: 'Projectile Guidance' },
];
const physicalArchitectureDiagram = 'Toy Catapult - Physical Architecture';
const energyReleaseDiagram = 'Toy Catapult - Energy Release';

async function checkRealizationNavigation(page: Page) {
  const viewSelector = page.getByTestId('viewselector-Related Elements');
  await viewSelector.click();
  const browser = page.locator('[data-representation-kind="form-related-elements"]');
  await expect(browser.getByText('Realized Operational Activities', { exact: true })).toBeVisible();
  await browser.getByText('Launch projectile', { exact: true }).click();
  await expect(browser.getByText('Realizing System Functions', { exact: true })).toBeVisible();
  await expect(browser.getByText('Release energy', { exact: true })).toBeVisible();
  await viewSelector.click();
}

test('models and reopens the Toy Catapult project', async ({ page, request }) => {
  test.setTimeout(420_000);
  page.setDefaultTimeout(12_000);
  const projects = new PlaywrightProject(request);
  const { projectId } = await projects.createCapellaProject(projectName);
  const projectUrl = `/projects/${projectId}/edit`;
  const explorer = new PlaywrightExplorer(page);
  const diagram = new PlaywrightDiagram(page);
  const workbench = new PlaywrightWorkbench(page);
  const { canvas, pane, edges } = diagram;
  const nodes = canvas.locator('.react-flow__node');
  const createDiagram = async (target: string, description: string, name: string) => {
    await diagram.waitForInitialLayout(() => explorer.createRepresentation(target, description, name));
    await expect(canvas).toBeVisible();
  };
  const openDiagram = async (name: string) => {
    await workbench.showRepresentation(name);
    await expect(canvas).toBeVisible();
  };
  const expandOnly = async (perspective: string) => {
    for (const other of perspectives.filter((candidate) => candidate !== perspective)) {
      await explorer.setExpanded(other, false);
    }
    await explorer.setExpanded(perspective);
  };
  const reopenProject = async () => {
    // Leaving the project closes its workbench; the model and the diagrams are then loaded again from the server.
    await page.goto('/projects');
    await page.goto(projectUrl);
    await explorer.setExpanded(`${projectName}.sysml`);
    await explorer.setExpanded('My Model Name');
  };
  const selectInCapellaDetails = async (treeItemLabel: string) => {
    await explorer.select(treeItemLabel);
    await page.getByRole('tab', { name: 'Capella', exact: true }).click();
  };

  try {
    await test.step('1. Open a new Capella project and inspect its four engineering levels', async () => {
      await page.goto(projectUrl);
      await explorer.setExpanded(`${projectName}.sysml`);
      await explorer.setExpanded('My Model Name');
      for (const perspective of perspectives) {
        await expect(await explorer.getTreeItemLabel(perspective)).toBeVisible();
      }
      await explorer.setExpanded(physicalArchitecture);
      await expect(await explorer.getTreeItemLabel('Functions')).toBeVisible();
      await expect(await explorer.getTreeItemLabel('Structure')).toBeVisible();
      await explorer.setExpanded(physicalArchitecture, false);
    });

    await test.step('2. Model the operational capability and reuse its actors in the OAB', async () => {
      await explorer.setExpanded(operationalAnalysis);
      await createDiagram('Capabilities', 'OCB - Operational Capability Blank', 'Toy Catapult Capabilities');
      await diagram.createNode(pane, { x: 220, y: 180 }, 'New Operational Capability', 'Entertain Child and Parent');
      await diagram.createNode(pane, { x: 530, y: 180 }, 'New Operational Actor', 'Child');
      await diagram.createNode(pane, { x: 530, y: 370 }, 'New Operational Actor', 'Parent');
      const capability = diagram.node('Entertain Child and Parent');
      await diagram.createEdge(capability, diagram.node('Child'), 'New Involvement');
      await expect(edges).toHaveCount(1);
      await diagram.createEdge(capability, diagram.node('Parent'), 'New Involvement');
      await expect(edges).toHaveCount(2);

      await explorer.setExpanded('Structure');
      await createDiagram('Structure', 'OAB - Operational Analysis Blank', 'Toy Catapult Operational Context');
      for (const actor of ['Child', 'Parent']) {
        const item = await explorer.getTreeItemLabel(actor);
        await diagram.dropOnBackground(item);
        await expect(diagram.node(actor)).toBeVisible();
        await expect(item).toHaveCount(1);
      }
    });

    await test.step('3. Decompose the operational activities in the OABD', async () => {
      await explorer.setExpanded('Functions');
      await createDiagram('Root Activity', 'OABD - Operational Activity Break Down', 'Toy Catapult Activities');
      await explorer.setExpanded('Root Activity');
      for (const [index, name] of ['Retrieve toy from storage', 'Play with toy', 'Return toy to storage'].entries()) {
        await pane.click({ button: 'right', position: { x: 200 + index * 190, y: 290 } });
        await diagram.runPaletteTool('New Operational Activity');
        await explorer.rename(`OA ${index + 1}`, name);
        await expect(diagram.node(name)).toBeVisible();
      }
      await diagram.fitToScreen();
      for (const [index, name] of ['Launch projectile', 'Prepare launch'].entries()) {
        await diagram.node('Play with toy').click({ button: 'right', position: { x: 10, y: 10 } });
        await diagram.runPaletteTool('New Operational Activity');
        await explorer.setExpanded('Play with toy');
        await explorer.rename(`OA ${index + 1}`, name);
        await expect(diagram.node(name)).toBeVisible();
        await expect(await explorer.getTreeItemLabel(name)).toBeVisible();
      }
      await expect(edges).toHaveCount(2);
    });

    await test.step('4. Reuse activities and create an interaction in the OAIB', async () => {
      await createDiagram(
        'Play with toy',
        'OAIB - Operational Activity Interaction Blank',
        'Toy Catapult Interactions'
      );
      for (const activity of ['Launch projectile', 'Prepare launch']) {
        const item = await explorer.getTreeItemLabel(activity);
        await diagram.dropOnBackground(item);
        await expect(diagram.node(activity)).toBeVisible();
        await expect(item).toHaveCount(1);
      }
      await diagram.createEdge(diagram.node('Prepare launch'), diagram.node('Launch projectile'), 'New Interaction');
      await expect(edges).toHaveCount(1);
      await explorer.setExpanded(operationalAnalysis, false);
    });

    await test.step('5. Define the black-box system context and its mission', async () => {
      await explorer.setExpanded(systemAnalysis);
      await createDiagram('Capabilities', 'MCB - Missions Capabilities Blank', 'Toy Catapult Missions');
      await diagram.createNode(pane, { x: 200, y: 180 }, 'New Mission', 'Entertain Child and Parent');
      await diagram.createNode(pane, { x: 400, y: 180 }, 'New Capability', 'Entertain Child');
      await diagram.createNode(pane, { x: 600, y: 180 }, 'New Capability', 'Engage Parent');
      const actors = ['Child', 'Projectile', 'Parents'];
      for (const [index, name] of actors.entries()) {
        await diagram.createNode(pane, { x: 230 + index * 190, y: 370 }, 'New System Actor', name);
      }

      await createDiagram('Structure', 'SAB - System Analysis Blank', 'Toy Catapult System Context');
      await diagram.renameNode(diagram.node('system'), 'Toy System');
      await expect(diagram.node('Toy System')).toBeVisible();
      await explorer.setExpanded('Structure');
      for (const name of actors) {
        const actor = await explorer.getTreeItemLabel(name);
        await diagram.dropOnBackground(actor);
        await expect(diagram.node(name)).toBeVisible();
        await expect(actor).toHaveCount(1);
      }
    });

    await test.step('6. Build the system function hierarchy in the SFBD', async () => {
      await explorer.setExpanded('Functions');
      await createDiagram('Root Function', 'SFBD - System Function Break Down', 'Toy Catapult System Functions');
      await explorer.setExpanded('Root Function');
      for (const [index, name] of functionNames.entries()) {
        await pane.click({ button: 'right', position: { x: 180 + index * 165, y: 300 } });
        await diagram.runPaletteTool('New System Function');
        await explorer.rename(`SF ${index + 1}`, name);
        await expect(diagram.node(name)).toBeVisible();
      }
      await explorer.setExpanded('Root Function');
      for (const name of functionNames) {
        await expect(await explorer.getTreeItemLabel(name)).toBeVisible();
      }
    });

    await test.step('7. Relate Release energy to the existing Launch projectile activity', async () => {
      await selectInCapellaDetails('Release energy');
      const realizations = page.getByTestId('Realized Operational Activities');
      await realizations.getByRole('combobox').click();
      await page.getByTestId('option-Launch projectile').click();
      await expect(realizations.getByTestId('reference-value-Launch projectile')).toBeVisible();
      await checkRealizationNavigation(page);
    });

    await test.step('8. Open an empty system data flow diagram on Release energy', async () => {
      await createDiagram('Release energy', 'SDFB - System Data Flow Blank', 'Toy Catapult System Data Flow');
      await expect(nodes).toHaveCount(0);
      await expect(edges).toHaveCount(0);
    });

    // Enable once the SDFB explorer drop and Functional Exchange tool are implemented (diagram-specs/sdfb).
    await test.step.skip('8. Insert neighboring functions and exchange between them in the SDFB', async () => {
      for (const name of ['Store energy', 'Release energy', 'Guide projectile']) {
        const item = await explorer.getTreeItemLabel(name);
        await diagram.dropOnBackground(item);
        await expect(diagram.node(name)).toBeVisible();
        await expect(item).toHaveCount(1);
      }
      await diagram.createEdge(diagram.node('Store energy'), diagram.node('Release energy'), 'New Functional Exchange');
      await expect(edges).toHaveCount(1);
      await explorer.rename('FE 1', 'Stored energy');
      await expect(canvas.getByText('Stored energy', { exact: true })).toBeVisible();
      await explorer.rename('Guide projectile', 'Guide the projectile');
      await expect(diagram.node('Guide the projectile')).toBeVisible();
      await explorer.rename('Guide the projectile', 'Guide projectile');
      await expect(diagram.node('Guide projectile')).toBeVisible();
    });

    await test.step('9–10. Create the logical components and allocate their functions', async () => {
      await expandOnly(logicalArchitecture);
      await createDiagram('Structure', 'LAB - Logical Architecture Blank', 'Toy Catapult Logical Architecture');
      for (const [index, allocation] of logicalAllocations.entries()) {
        await diagram.createNode(pane, { x: 120 + index * 195, y: 250 }, 'New Component', allocation.component);
        const component = diagram.node(allocation.component);
        await diagram.createNode(component, { x: 10, y: 10 }, 'New Function', allocation.function);
        await diagram.expectNodeInside(diagram.node(allocation.function), component);
      }
      await explorer.setExpanded('Structure');
      await explorer.setExpanded('system');
      for (const { component } of logicalAllocations) {
        await expect(await explorer.getTreeItemLabel(component)).toBeVisible();
      }
    });

    await test.step('11. Create a component exchange in the LAB', async () => {
      await diagram.createEdge(diagram.node('Arm'), diagram.node('Trigger'), 'New Component Exchange');
      await expect(edges).toHaveCount(1);
    });

    await test.step('12. Reuse logical components in a second LAB and rename one of them', async () => {
      await createDiagram('Structure', 'LAB - Logical Architecture Blank', 'Toy Catapult Energy Release');
      for (const component of ['Arm', 'Trigger']) {
        const item = await explorer.getTreeItemLabel(component);
        await diagram.dropOnBackground(item);
        await expect(diagram.node(component)).toBeVisible();
        await expect(item).toHaveCount(1);
      }
      await explorer.rename('Arm', 'Throwing Arm');
      await expect(diagram.node('Throwing Arm')).toBeVisible();
      await expect(diagram.node('Trigger')).toBeVisible();
      await expect(await explorer.getTreeItemLabel('Throwing Arm')).toHaveCount(1);
      await openDiagram('Toy Catapult Logical Architecture');
      await expect(diagram.node('Throwing Arm')).toBeVisible();
      await expect(diagram.node('Arm')).toHaveCount(0);
    });

    await test.step('13. Create and name a functional exchange and a functional chain in the LAB', async () => {
      await diagram.createEdge(diagram.node('Store energy'), diagram.node('Release energy'), 'New Functional Exchange');
      await expect(edges).toHaveCount(2);
      await explorer.setExpanded('Functions');
      await explorer.setExpanded('Root Function');
      await explorer.rename('FE 1', 'Energy transfer');
      await expect(canvas.getByText('Energy transfer', { exact: true })).toBeVisible();

      await pane.click({ button: 'right', position: await diagram.backgroundPosition() });
      await diagram.runPaletteTool('New Functional Chain');
      const chainDialog = page.getByRole('dialog');
      await chainDialog.getByTestId('Functions-toggle').click();
      await chainDialog.getByTestId('Root Function-toggle').click();
      await chainDialog.getByText('Energy transfer', { exact: true }).click();
      await chainDialog.getByTestId('confirm-action').click();
      await diagram.renameNode(diagram.node('FunctionalChain 1'), 'Launch chain');
      await expect(diagram.node('Launch chain')).toBeVisible();
      await expect(await explorer.getTreeItemLabel('Launch chain')).toBeVisible();
    });

    await test.step('14. Review the system functions in contextual tables', async () => {
      await expandOnly(systemAnalysis);
      await explorer.setExpanded('Functions');
      await explorer.setExpanded('Root Function');
      const table = page.getByTestId('table-representation');

      await explorer.openNewRepresentationDialog('Functions');
      await page.getByTestId('representationDescription').click();
      const descriptions = page.getByRole('listbox').getByRole('option');
      await expect(descriptions.filter({ hasText: 'Function Table' })).toHaveText(['Function Table']);
      await page.getByTestId('Function Table').click();
      const defaultName = await page.getByTestId('name').inputValue();
      for (const perspective of perspectives) {
        expect(defaultName).not.toContain(perspective);
      }
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('create-representation')).toHaveCount(0);

      await explorer.createRepresentation('Functions', 'Function Table', 'Toy Catapult Function Inventory');
      const rows = table.getByTestId('table-row-header');
      await expect(rows.getByText('Root Function', { exact: true })).toBeVisible();
      await rows
        .getByText('Root Function', { exact: true })
        .locator('xpath=ancestor::tr')
        .getByTestId('table-row-expand-header')
        .getByRole('button')
        .click();
      await expect(rows).toHaveCount(functionNames.length + 1);
      for (const name of functionNames) {
        await expect(rows.getByText(name, { exact: true })).toBeVisible();
      }

      await rows
        .getByText('Release energy', { exact: true })
        .locator('xpath=ancestor::tr')
        .getByRole('button', { name: 'Row actions', exact: true })
        .click();
      await page.getByTestId('context-menu-entry-Add subfunction').click();
      await explorer.setExpanded('Release energy');
      await expect(await explorer.getTreeItemLabel('Function 1')).toBeVisible();

      await explorer.createRepresentation('Release energy', 'Function Table', 'Release Energy Subfunctions');
      await expect(workbench.representationTab('Release Energy Subfunctions')).toHaveAttribute('aria-selected', 'true');
      await expect(rows).toHaveCount(1);
      await expect(rows.getByText('Function 1', { exact: true })).toBeVisible();
      await explorer.rename('Function 1', 'Apply stored energy');
      const subfunction = rows.getByText('Apply stored energy', { exact: true });
      await expect(subfunction).toBeVisible();

      await openDiagram('Toy Catapult System Functions');
      await expect(diagram.node('Apply stored energy')).toBeVisible();
      await workbench.showRepresentation('Release Energy Subfunctions');
      await subfunction.locator('xpath=ancestor::tr').getByRole('button', { name: 'Row actions', exact: true }).click();
      await page.getByTestId('context-menu-entry-Delete function').click();
      await expect(rows).toHaveCount(0);
      await expect(await explorer.getTreeItemLabel('Apply stored energy')).toHaveCount(0);
      await openDiagram('Toy Catapult System Functions');
      await expect(diagram.node('Apply stored energy')).toHaveCount(0);
    });

    // Enable steps 15 to 18 once the PAB is implemented (diagram-specs/pab).
    await test.step.skip('15. Deploy behavior components on physical nodes in a PAB', async () => {
      await expandOnly(physicalArchitecture);
      await explorer.setExpanded('Structure');
      await createDiagram('Structure', 'PAB - Physical Architecture Blank', physicalArchitectureDiagram);
      await expect(nodes).toHaveCount(0);
      await diagram.dropOnBackground(await explorer.getTreeItemLabel('system'));
      await diagram.renameNode(diagram.node('system'), projectName);
      const root = diagram.node(projectName);
      await diagram.fitToScreen();
      for (const [index, node] of physicalNodes.entries()) {
        await diagram.createNode(root, { x: 40 + index * 30, y: 80 }, 'New Node Component', node);
        await diagram.expectNodeInside(diagram.node(node), root);
      }
      for (const { behavior, host } of physicalBehaviors) {
        await diagram.createNode(diagram.node(host), { x: 10, y: 10 }, 'Deploy Behavior Component', behavior);
        await diagram.expectNodeInside(diagram.node(behavior), diagram.node(host));
      }

      // Deployed behaviors remain owned by the root Physical System.
      await explorer.setExpanded(projectName);
      for (const name of [...physicalNodes, ...physicalBehaviors.map(({ behavior }) => behavior)]) {
        await expect(await explorer.getTreeItemLabel(name)).toHaveCount(1);
      }
      for (const name of physicalNodes) {
        await selectInCapellaDetails(name);
        await expect(page.getByTestId('Nature')).toContainText('node');
      }
      for (const { behavior } of physicalBehaviors) {
        await selectInCapellaDetails(behavior);
        await expect(page.getByTestId('Nature')).toContainText('behavior');
      }
      await expect(edges).toHaveCount(0);

      await diagram.node('Base').click({ button: 'right', position: { x: 10, y: 10 } });
      await diagram.runPaletteTool('Manage Node Deployment');
      const deploymentDialog = page.getByRole('dialog');
      await deploymentDialog.getByText('Base', { exact: true }).click();
      await deploymentDialog.getByTestId('confirm-action').click();
      await expect(page.getByRole('alert')).toBeVisible();
      await expect(diagram.node('Base')).toHaveCount(1);
      await diagram.expectNodeInside(diagram.node('Base'), root);
    });

    await test.step.skip('16. Allocate physical functions to the behavior components', async () => {
      for (const { behavior, function: name } of physicalBehaviors) {
        const component = diagram.node(behavior);
        await diagram.createNode(component, { x: 10, y: 10 }, 'New Function', name);
        await diagram.expectNodeInside(diagram.node(name), component);
      }
      await explorer.setExpanded('Functions');
      await explorer.setExpanded('Root Function');
      for (const name of functionNames) {
        await expect(await explorer.getTreeItemLabel(name)).toHaveCount(1);
      }

      // A Physical Function cannot be allocated to a Node Physical Component.
      await diagram.node('Store energy').dragTo(diagram.node('Spring'), { targetPosition: { x: 8, y: 8 } });
      await diagram.expectNodeInside(diagram.node('Store energy'), diagram.node('Energy Storage'));
    });

    await test.step.skip('17. Create the physical functional and component exchanges', async () => {
      for (const [index, exchange] of physicalFunctionalExchanges.entries()) {
        await diagram.createEdge(
          diagram.node(exchange.source),
          diagram.node(exchange.target),
          'New Functional Exchange'
        );
        await expect(edges).toHaveCount(index + 1);
        await explorer.rename(`FE ${index + 1}`, exchange.name);
        await expect(canvas.getByText(exchange.name, { exact: true })).toBeVisible();
      }
      for (const [index, exchange] of physicalComponentExchanges.entries()) {
        await diagram.createEdge(
          diagram.node(exchange.source),
          diagram.node(exchange.target),
          'New Component Exchange'
        );
        await expect(edges).toHaveCount(physicalFunctionalExchanges.length + index + 1);
        await explorer.rename(`CE ${index + 1}`, exchange.name);
        await expect(canvas.getByText(exchange.name, { exact: true })).toBeVisible();
      }
      await expect(edges).toHaveCount(physicalFunctionalExchanges.length + physicalComponentExchanges.length);

      await selectInCapellaDetails('Energy transfer');
      const allocatedExchanges = page.getByTestId('Allocated Functional Exchanges');
      await allocatedExchanges.getByRole('combobox').click();
      await page.getByTestId('option-Stored energy').click();
      await selectInCapellaDetails('Launch transfer');
      await selectInCapellaDetails('Energy transfer');
      await expect(allocatedExchanges.getByTestId('reference-value-Stored energy')).toBeVisible();
    });

    await test.step.skip('18. Reuse physical elements in a second PAB', async () => {
      await createDiagram('Structure', 'PAB - Physical Architecture Blank', energyReleaseDiagram);
      for (const name of ['Spring', 'Latch', 'Energy Storage', 'Release Control']) {
        const item = await explorer.getTreeItemLabel(name);
        await diagram.dropOnBackground(item);
        await expect(diagram.node(name)).toBeVisible();
        await expect(item).toHaveCount(1);
      }
      for (const behavior of ['Energy Storage', 'Release Control']) {
        await diagram.node(behavior).click({ button: 'right', position: { x: 10, y: 10 } });
        await diagram.runPaletteTool('Show all contained elements');
      }
      await diagram.expectNodeInside(diagram.node('Energy Storage'), diagram.node('Spring'));
      await diagram.expectNodeInside(diagram.node('Release Control'), diagram.node('Latch'));
      await diagram.expectNodeInside(diagram.node('Store energy'), diagram.node('Energy Storage'));
      await diagram.expectNodeInside(diagram.node('Release energy'), diagram.node('Release Control'));
      await expect(canvas.getByText('Stored energy', { exact: true })).toBeVisible();
      await expect(canvas.getByText('Energy transfer', { exact: true })).toBeVisible();
      for (const hidden of ['Base', 'Cup', 'Arm', 'Projectile Holding', 'Projectile Guidance', 'Hold projectile']) {
        await expect(diagram.node(hidden)).toHaveCount(0);
      }

      await explorer.rename('Energy Storage', 'Spring Energy Storage');
      await expect(diagram.node('Spring Energy Storage')).toBeVisible();
      await openDiagram(physicalArchitectureDiagram);
      await expect(diagram.node('Spring Energy Storage')).toBeVisible();

      await openDiagram(energyReleaseDiagram);
      await diagram.node('Spring Energy Storage').click({ button: 'right', position: { x: 10, y: 10 } });
      await diagram.runPaletteTool('Delete from Diagram');
      await expect(diagram.node('Spring Energy Storage')).toHaveCount(0);
      await expect(diagram.node('Store energy')).toHaveCount(0);
      await expect(await explorer.getTreeItemLabel('Spring Energy Storage')).toHaveCount(1);
      await openDiagram(physicalArchitectureDiagram);
      await diagram.expectNodeInside(diagram.node('Spring Energy Storage'), diagram.node('Spring'));
      await diagram.expectNodeInside(diagram.node('Store energy'), diagram.node('Spring Energy Storage'));

      await openDiagram(energyReleaseDiagram);
      await diagram.dropOnBackground(await explorer.getTreeItemLabel('Spring Energy Storage'));
      await diagram.node('Spring Energy Storage').click({ button: 'right', position: { x: 10, y: 10 } });
      await diagram.runPaletteTool('Show all contained elements');
      await diagram.expectNodeInside(diagram.node('Spring Energy Storage'), diagram.node('Spring'));
      await diagram.expectNodeInside(diagram.node('Store energy'), diagram.node('Spring Energy Storage'));
      await expect(canvas.getByText('Stored energy', { exact: true })).toBeVisible();
      await expect(canvas.getByText('Energy transfer', { exact: true })).toBeVisible();
    });

    await test.step('19. Leave and reopen the project, then check the logical model and the realization', async () => {
      await reopenProject();
      await expandOnly(logicalArchitecture);
      await explorer.setExpanded('Structure');
      await openDiagram('Toy Catapult Logical Architecture');
      await expect(diagram.node('Throwing Arm')).toBeVisible();
      await expect(diagram.node('Launch chain')).toBeVisible();
      await expect(canvas.getByText('Energy transfer', { exact: true })).toBeVisible();
      await expect(edges).toHaveCount(2);
      for (const allocation of logicalAllocations) {
        const component = allocation.component === 'Arm' ? 'Throwing Arm' : allocation.component;
        await diagram.expectNodeInside(diagram.node(allocation.function), diagram.node(component));
      }
      await openDiagram('Toy Catapult Energy Release');
      await expect(diagram.node('Throwing Arm')).toBeVisible();
      await expect(diagram.node('Trigger')).toBeVisible();
      await expect(diagram.node('Frame')).toHaveCount(0);

      await expandOnly(systemAnalysis);
      await explorer.setExpanded('Functions');
      await explorer.setExpanded('Root Function');
      await explorer.setExpanded('Release energy');
      await openDiagram('Toy Catapult System Data Flow');
      await selectInCapellaDetails('Release energy');
      await expect(
        page.getByTestId('Realized Operational Activities').getByTestId('reference-value-Launch projectile')
      ).toBeVisible();
      await checkRealizationNavigation(page);
    });

    // Enable once steps 15 to 18 are enabled.
    await test.step.skip('19. Check the physical architecture after reopening the project', async () => {
      await expandOnly(physicalArchitecture);
      await explorer.setExpanded('Structure');
      await openDiagram(physicalArchitectureDiagram);
      for (const name of physicalNodes) {
        await diagram.expectNodeInside(diagram.node(name), diagram.node(projectName));
      }
      for (const { behavior, host, function: name } of physicalBehaviors) {
        const component = behavior === 'Energy Storage' ? 'Spring Energy Storage' : behavior;
        await diagram.expectNodeInside(diagram.node(component), diagram.node(host));
        await diagram.expectNodeInside(diagram.node(name), diagram.node(component));
      }
      await expect(edges).toHaveCount(physicalFunctionalExchanges.length + physicalComponentExchanges.length);
      await openDiagram(energyReleaseDiagram);
      await diagram.expectNodeInside(diagram.node('Spring Energy Storage'), diagram.node('Spring'));
      await diagram.expectNodeInside(diagram.node('Release Control'), diagram.node('Latch'));
      await expect(canvas.getByText('Stored energy', { exact: true })).toBeVisible();
      await expect(canvas.getByText('Energy transfer', { exact: true })).toBeVisible();

      await explorer.setExpanded(projectName);
      await selectInCapellaDetails('Spring Energy Storage');
      await expect(page.getByTestId('Nature')).toContainText('behavior');
      await selectInCapellaDetails('Energy transfer');
      await expect(
        page.getByTestId('Allocated Functional Exchanges').getByTestId('reference-value-Stored energy')
      ).toBeVisible();
    });
  } finally {
    await projects.deleteProject(projectId);
  }
});
