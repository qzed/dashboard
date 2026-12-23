import { getHost, getHostStatus } from '@/lib/hosts';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    const host = await getHost((await params).id);

    if (!host) {
        return Response.json({ error: 'Unknown host' }, { status: 404 });
    }

    return Response.json(
        { status: await getHostStatus(host) },
        { headers: { 'Cache-Control': 'no-store' } },
    );
}
