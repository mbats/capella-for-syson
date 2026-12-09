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
import { expect, type Locator, type Page } from '@playwright/test';
import { commitDirectEdit } from './PlaywrightDirectEdit';

const MODEL_NODES = '.react-flow__nodes > .react-flow__node:not(.react-flow__node-handleNode)';

export class PlaywrightDiagram {
  readonly page: Page;
  readonly canvas: Locator;
  readonly pane: Locator;
  readonly edges: Locator;

  constructor(page: Page) {
    this.page = page;
    this.canvas = page.getByTestId('rf__wrapper');
    this.pane = this.canvas.locator('.react-flow__pane');
    this.edges = this.canvas.locator('.react-flow__edge');
  }

  async openPalette(): Promise<void> {
    await this.page.getByTestId('rf__wrapper').click({
      button: 'right',
      position: { x: 250, y: 250 },
    });
  }

  async waitForInitialLayout(openDiagram: () => Promise<unknown>): Promise<void> {
    const [response] = await Promise.all([
      this.page.waitForResponse((response) => {
        const request = response.request();
        if (request.method() !== 'POST' || !request.url().includes('/api/graphql')) {
          return false;
        }
        const body = request.postDataJSON();
        return body?.operationName === 'layoutDiagram' && body?.variables?.input?.cause === 'refresh';
      }),
      openDiagram(),
    ]);

    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body.errors).toBeUndefined();
    expect(body.data.layoutDiagram.__typename).toBe('SuccessPayload');
  }

  /**
   * Returns the node whose label is exactly the given name.
   */
  node(name: string): Locator {
    return this.canvas
      .getByText(name, { exact: true })
      .locator('xpath=ancestor::div[@data-id and contains(@class, "react-flow__node")][1]');
  }

  async fitToScreen(): Promise<void> {
    await this.canvas.getByTestId('fit-to-screen').click();
  }

  async renameNode(node: Locator, name: string): Promise<void> {
    await node.click();
    await this.page.keyboard.press('F2');
    await commitDirectEdit(this.page, name);
  }

  /**
   * Runs a palette tool opened on the target and renames the node it creates.
   */
  async createNode(target: Locator, position: { x: number; y: number }, tool: string, name: string): Promise<void> {
    const nodes = this.canvas.locator(MODEL_NODES);
    const existingIds = await nodes.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-id'))
    );
    const newNode = this.canvas.locator(`${MODEL_NODES}${existingIds.map((id) => `:not([data-id="${id}"])`).join('')}`);
    await target.click({ button: 'right', position });
    await this.runPaletteTool(tool);
    await expect(newNode).toBeVisible();
    const canSelectNode = await newNode.evaluate((node) => {
      const bounds = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2));
    });
    if (!canSelectNode) {
      await this.fitToScreen();
    }
    await this.renameNode(newNode, name);
    await expect(this.node(name)).toBeVisible();
  }

  async runPaletteTool(tool: string): Promise<void> {
    await this.page.getByTestId('Palette').getByTestId(`tool-${tool}`).last().click();
  }

  /**
   * Draws an edge from the source creation handle and runs the given tool when several connectors are offered.
   */
  async createEdge(source: Locator, target: Locator, tool: string): Promise<void> {
    const edgeCount = await this.edges.count();
    const edgeTool = this.page.getByTestId(`tool-${tool}`).last();
    await source.click({ position: { x: 10, y: 10 } });
    await this.page.getByTestId('creationhandle--right').hover();
    await this.page.mouse.down();
    await target.hover({ position: { x: 10, y: 10 } });
    await target.hover({ position: { x: 20, y: 10 } });
    await this.page.mouse.up();
    // Sirius Web executes the tool directly when only one connector is available.
    await expect.poll(async () => (await edgeTool.isVisible()) || (await this.edges.count()) > edgeCount).toBe(true);
    if (await edgeTool.isVisible()) {
      await edgeTool.click();
    }
  }

  /**
   * Returns a position of the pane that no node covers, fitting and zooming out the diagram when none is free.
   */
  async backgroundPosition(): Promise<{ x: number; y: number }> {
    let position = await this.findFreePanePosition();
    if (!position) {
      await this.fitToScreen();
      position = await this.findFreePanePosition();
    }
    for (let zoomOut = 0; !position && zoomOut < 3; zoomOut++) {
      await this.canvas.getByTestId('zoom-out').click();
      position = await this.findFreePanePosition();
    }
    expect(position, 'a free area of the diagram background').toBeDefined();
    return position!;
  }

  async dropOnBackground(item: Locator): Promise<void> {
    await item.dragTo(this.pane, { targetPosition: await this.backgroundPosition() });
  }

  /**
   * Checks that a node is displayed inside another one.
   */
  async expectNodeInside(child: Locator, parent: Locator): Promise<void> {
    await expect
      .poll(async () => {
        const childBounds = await child.boundingBox();
        const parentBounds = await parent.boundingBox();
        return (
          !!childBounds &&
          !!parentBounds &&
          childBounds.x >= parentBounds.x &&
          childBounds.y >= parentBounds.y &&
          childBounds.x + childBounds.width <= parentBounds.x + parentBounds.width &&
          childBounds.y + childBounds.height <= parentBounds.y + parentBounds.height
        );
      })
      .toBe(true);
  }

  private async findFreePanePosition(): Promise<{ x: number; y: number } | undefined> {
    return await this.pane.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      const positions = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85].flatMap((x) =>
        [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].map((y) => ({
          x: Math.round(bounds.width * x),
          y: Math.round(bounds.height * y),
        }))
      );
      const occupiedAreas = Array.from(element.querySelectorAll('.react-flow__node, .react-flow__controls')).map(
        (occupiedElement) => occupiedElement.getBoundingClientRect()
      );
      const margin = 40;
      return positions.find(({ x, y }) => {
        const absoluteX = bounds.left + x;
        const absoluteY = bounds.top + y;
        return !occupiedAreas.some(
          (occupied) =>
            absoluteX >= occupied.left - margin &&
            absoluteX <= occupied.right + margin &&
            absoluteY >= occupied.top - margin &&
            absoluteY <= occupied.bottom + margin
        );
      });
    });
  }
}
