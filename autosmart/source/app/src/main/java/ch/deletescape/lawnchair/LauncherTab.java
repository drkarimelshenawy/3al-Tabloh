/*
 * Copyright (C) 2017 Paranoid Android
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

package ch.deletescape.lawnchair;

import ch.deletescape.lawnchair.overlay.ILauncherClient;

public class LauncherTab {

    // The car surface owns both edges; don't bind Google's legacy feed service.
    private final ILauncherClient mLauncherClient = new DisabledOverlay();

    public LauncherTab(Launcher launcher) {
        launcher.setLauncherOverlay(null);
    }

    protected ILauncherClient getClient() {
        return mLauncherClient;
    }

    private static final class DisabledOverlay implements ILauncherClient {
        @Override public void onStart() {}
        @Override public void onStop() {}
        @Override public void onPause() {}
        @Override public void onResume() {}
        @Override public void onDestroy() {}
        @Override public void onAttachedToWindow() {}
        @Override public void onDetachedFromWindow() {}
        @Override public void remove() {}
        @Override public void openOverlay(boolean animate) {}
        @Override public void hideOverlay(boolean animate) {}
        @Override public void startMove() {}
        @Override public void endMove() {}
        @Override public void updateMove(float progress) {}
        @Override public boolean isConnected() { return false; }
    }
}
