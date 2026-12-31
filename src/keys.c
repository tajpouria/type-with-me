#include <string.h>
static const unsigned char d[] = {
#embed "keys.bin"
};
void twm_keys(unsigned char *o, unsigned long long at, unsigned long long n) { memcpy(o, d + at, n); }
