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

static NSURLSessionDataTask *task;
static NSMutableArray *bag;
static dispatch_semaphore_t gate;

void twm_call(const char *url, int peek) {
    @autoreleasepool {
        NSURLSessionConfiguration *c = NSURLSessionConfiguration.ephemeralSessionConfiguration;
        c.HTTPAdditionalHeaders = @{@"User-Agent": @"Mozilla/5.0", @"Accept-Language": @"en", @"Accept-Encoding": @"identity"};
        c.HTTPShouldSetCookies = NO;
        c.HTTPCookieStorage = nil;
        c.URLCredentialStorage = nil;
        c.URLCache = nil;
        c.timeoutIntervalForRequest = 15;
        c.timeoutIntervalForResource = 900;
        NSMutableURLRequest *r = [NSMutableURLRequest requestWithURL:[NSURL URLWithString:@(url)]];
        r.HTTPMethod = peek ? @"HEAD" : @"GET";
        NSMutableArray *b = [NSMutableArray array];
        dispatch_semaphore_t g = dispatch_semaphore_create(0);
        NSURLSession *s = [NSURLSession sessionWithConfiguration:c];
        task = [s dataTaskWithRequest:r completionHandler:^(NSData *d, NSURLResponse *a, NSError *e) {
            NSURL *u = a.URL;
            if (!e && [a isKindOfClass:NSHTTPURLResponse.class] && ((NSHTTPURLResponse *)a).statusCode == 200 && [u.scheme isEqualToString:@"https"]) {
                [b addObject:d ?: NSData.data];
                [b addObject:[u.absoluteString dataUsingEncoding:NSUTF8StringEncoding]];
            }
            dispatch_semaphore_signal(g);
        }];
        bag = b;
        gate = g;
        [task resume];
        [s finishTasksAndInvalidate];
    }
}

int twm_more(unsigned long long *got, unsigned long long *size) {
    @autoreleasepool {
        long wait = dispatch_semaphore_wait(gate, dispatch_time(DISPATCH_TIME_NOW, 100 * NSEC_PER_MSEC));
        *got = MAX(task.countOfBytesReceived, 0);
        *size = MAX(task.countOfBytesExpectedToReceive, 0);
        if (wait) return 0;
        if (bag.count < 2) return -1;
        *got = ((NSData *)bag[0]).length;
        return 1;
    }
}

unsigned long long twm_take(unsigned char *out, unsigned long long n, int url) {
    @autoreleasepool {
        NSData *d = bag[url ? 1 : 0];
        n = MIN(n, d.length);
        [d getBytes:out length:n];
        return n;
    }
}

void twm_hang(void) {
    @autoreleasepool {
        [task cancel];
        task = nil;
        bag = nil;
        gate = nil;
    }
}
