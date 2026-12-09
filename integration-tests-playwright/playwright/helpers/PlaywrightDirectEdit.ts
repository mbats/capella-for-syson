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
import { expect, type Page } from '@playwright/test';

/**
 * Replaces the value of the direct edit field opened on a diagram element or a tree item and commits it.
 */
export async function commitDirectEdit(page: Page, name: string): Promise<void> {
  const input = page.getByTestId('name-edit').getByRole('textbox');
  await expect(input).not.toHaveValue('');
  await input.fill(name);
  await input.press('Enter');
}
