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
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { PlaywrightDiagram } from './PlaywrightDiagram';

export class PlaywrightWorkbench {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async openRepresentation(representationTestId: string): Promise<void> {
    await expect(this.page.getByTestId('capella-onboard-area')).toBeAttached();
    await new PlaywrightDiagram(this.page).waitForInitialLayout(() =>
      this.page.getByTestId(representationTestId).click()
    );
    await expect(this.page.getByTestId('rf__wrapper')).toBeAttached();
  }

  /**
   * Returns the editor tab of an opened representation.
   */
  representationTab(representationLabel: string) {
    // The Details view also shows a tab with this test id for a selected representation: only editor tabs can be closed.
    return this.page
      .getByTestId(`representation-tab-${representationLabel}`)
      .filter({ has: this.page.getByTestId(`close-representation-tab-${representationLabel}`) });
  }

  /**
   * Shows a representation from the explorer when it is visible there, or from its editor tab otherwise.
   */
  async showRepresentation(representationLabel: string): Promise<void> {
    const tab = this.representationTab(representationLabel);
    const treeItem = this.page
      .locator('[data-testid^="explorer://"]')
      .first()
      .locator(`[data-treeitemlabel="${representationLabel}"]`);
    // Switching to a representation right after a semantic change may receive a completed diagram subscription,
    // which closes the tab: let the representations of the editing context finish their refresh first.
    await this.page.waitForTimeout(3_000);
    // Opening from the explorer does not depend on the scroll position of the tab bar.
    if (await treeItem.isVisible()) {
      await treeItem.click();
    } else {
      await tab.getByText(representationLabel, { exact: true }).click();
    }
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }

  async openView(viewId: string): Promise<void> {
    await expect(this.page.getByTestId(viewId)).toBeAttached();
    await this.page.getByTestId(viewId).click();
  }
}
