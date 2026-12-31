#import <AVFoundation/AVFoundation.h>

static AVPlayer *player;

void twm_tune(const char *url) {
    @autoreleasepool {
        [player pause];
        player = url[0] ? [AVPlayer playerWithURL:[NSURL URLWithString:@(url)]] : nil;
        [player play];
    }
}

int twm_live(float volume) {
    @autoreleasepool {
        player.volume = volume;
        if (!player || player.status == AVPlayerStatusFailed || player.currentItem.status == AVPlayerItemStatusFailed) return -1;
        return player.timeControlStatus == AVPlayerTimeControlStatusPlaying;
    }
}
