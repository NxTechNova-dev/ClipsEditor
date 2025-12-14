
export interface StockMediaAsset {
    id: string;
    type: 'image' | 'video';
    url: string;
    thumbnail: string;
    source: 'pexels' | 'unsplash' | 'pixabay';
    author: string;
    authorUrl: string;
    duration?: number; // for videos
}

export class StockMediaService {
    private static PEXELS_API_KEY = process.env.PEXELS_API_KEY;

    static async searchVideo(query: string, perPage: number = 5): Promise<StockMediaAsset[]> {
        console.log(`Searching stock videos for: ${query}`);

        // In a real implementation, fetch from Pexels API
        // const res = await fetch(`https://api.pexels.com/videos/search?query=${query}&per_page=${perPage}`, {
        //   headers: { Authorization: this.PEXELS_API_KEY || '' }
        // });

        // Mock response for verification
        return [
            {
                id: 'mock-1',
                type: 'video',
                url: 'https://files.vidstack.io/sprite-fight/720p.mp4', // Safe dummy video
                thumbnail: 'https://images.pexels.com/photos/8566473/pexels-photo-8566473.jpeg?auto=compress&cs=tinysrgb&dpr=2&w=500',
                source: 'pexels',
                author: 'Mock Artist',
                authorUrl: '#',
                duration: 15
            },
            {
                id: 'mock-2',
                type: 'video',
                url: 'https://files.vidstack.io/sprite-fight/720p.mp4',
                thumbnail: 'https://images.pexels.com/photos/4482705/pexels-photo-4482705.jpeg?auto=compress&cs=tinysrgb&dpr=2&w=500',
                source: 'pexels',
                author: 'Mock Artist 2',
                authorUrl: '#',
                duration: 10
            }
        ];
    }

    static async searchImage(query: string, perPage: number = 5): Promise<StockMediaAsset[]> {
        console.log(`Searching stock images for: ${query}`);
        // Mock response
        return [
            {
                id: 'mock-img-1',
                type: 'image',
                url: 'https://images.pexels.com/photos/1108099/pexels-photo-1108099.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=750&w=1260',
                thumbnail: 'https://images.pexels.com/photos/1108099/pexels-photo-1108099.jpeg?auto=compress&cs=tinysrgb&dpr=2&w=500',
                source: 'pexels',
                author: 'Cheetah',
                authorUrl: '#'
            }
        ];
    }
}
