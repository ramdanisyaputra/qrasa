import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

let echoInstance: Echo<'reverb'> | null = null;

const createEchoInstance = (): Echo<'reverb'> | null => {
    const appKey = import.meta.env.VITE_REVERB_APP_KEY;

    if (typeof window === 'undefined' || typeof appKey !== 'string' || appKey === '') {
        return null;
    }

    const wsHost = import.meta.env.VITE_REVERB_HOST || window.location.hostname;
    const configuredPort = Number(import.meta.env.VITE_REVERB_PORT || 443);
    const wsPort = Number.isFinite(configuredPort) ? configuredPort : 443;
    const scheme = import.meta.env.VITE_REVERB_SCHEME || window.location.protocol.replace(':', '');
    const forceTLS = scheme === 'https';

    const pusherClient = new Pusher(appKey, {
        cluster: '',
        wsHost,
        wsPort,
        wssPort: wsPort,
        forceTLS,
        enabledTransports: ['ws', 'wss'],
    });

    return new Echo({
        broadcaster: 'reverb',
        key: appKey,
        wsHost,
        wsPort,
        wssPort: wsPort,
        forceTLS,
        enabledTransports: ['ws', 'wss'],
        client: pusherClient,
    });
};

export const getEcho = (): Echo<'reverb'> | null => {
    if (echoInstance !== null) {
        return echoInstance;
    }

    echoInstance = createEchoInstance();

    return echoInstance;
};

export const initializeEcho = (): void => {
    getEcho();
};
