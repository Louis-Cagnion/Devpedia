---
order: 2
---

# Partitioning and LVM

Once [the operating system is chosen](/?c=administration-systeme&p=virtualisation-et-choix-dos), installing it requires deciding how to organize the available disk space. This chapter covers classic partitioning and its alignment, mounting partitions and the `/etc/fstab` file, encryption, and LVM, a tool that makes this organization more flexible.

## Partitioning: splitting a disk into independent zones

A physical disk can be split into several **partitions**, each treated by the system as a separate disk, with its own filesystem and its own mount point (the location where its content appears in the directory tree, see [File structure and paths](/?c=bases-de-l-informatique&p=arborescence-et-chemins)).

```text
Physical disk (500 GB)
┌──────────────┬──────────────┬──────────────────────────┐
│ /boot (1 GiB)│ swap (4 GiB) │ / (root, the rest)       │
│  /dev/sda1   │  /dev/sda2   │  /dev/sda3               │
└──────────────┴──────────────┴──────────────────────────┘
```

Separating, for instance, `/` (the system) from `/home` (user data) onto two distinct partitions isolates the two: a `/` that fills up entirely (logs, updates) doesn't block writing new user data to `/home`, and reinstalling the system can be limited to the `/` partition without touching user data.

### A partition's name is not its mount point

Linux represents each disk and each partition by a special file in the `/dev` folder (*devices*).

| Notation | What it designates |
|---|---|
| `/dev/sda` | a whole disk (the first of this type) |
| `/dev/sda3` | partition number 3 of this disk |
| `/` | a folder: the **root**, top of the tree |

"The root is on `sda3`" means that the **kernel** (the central program of the system, see [how a computer boots](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage)) mounts the `/dev/sda3` partition on the `/` folder. **Mounting** is making the content of a partition visible in a folder.

### The classic partitions: /boot, swap, /usr/src

| Partition | Content | Why separate |
|---|---|---|
| `/boot` | the kernel and the files of the **boot loader** (the small program that loads the kernel, often [GRUB](https://www.gnu.org/software/grub/manual/grub/grub.html)) | the loader acts before the system exists, with reduced reading abilities: a simple partition stays readable even if the root is encrypted or under LVM (sections below) |
| **swap** | an extension of the main memory (the RAM): the system moves little-used data there when RAM is full ([`swapon(8)`](https://man7.org/linux/man-pages/man8/swapon.8.html) enables it) | it is an exchange area, with no files and no mount point |
| `/usr/src` | the kernel sources (the program text from which it is built) | bulky: kept apart, they don't fill up the root |

`/boot` has a fixed size, chosen at installation (1 GiB in the examples here). Nothing requires it to be the first partition: the loader's configuration designates the partition to read.

### Two "root" in grub.cfg

`grub.cfg`, GRUB's configuration file, uses the word `root` for two different things:

```bash
set root=(hd0,1)                   # GRUB reads its files there: disk 0, partition 1
linux /vmlinuz-X root=/dev/sda3    # loads the kernel; root=: partition mounted on /
```

| Notation | Who reads it | Designates here |
|---|---|---|
| `set root=(hd0,1)` | GRUB (which counts disks from 0, partitions from 1) | `/boot` (`sda1`) |
| `root=/dev/sda3` | the kernel | the root `/` (`sda3`) |

Since GRUB reads the `/boot` partition directly, the kernel path is written `/vmlinuz-X`, without `/boot` in front.

## Aligning partitions: starting on a disk boundary

A disk does not read and write byte by byte, but in **blocks**. Three sizes coexist, and they must be told apart:

| Word | Definition | Usual size |
|---|---|---|
| **Sector** | the smallest numbered unit of the disk, the one `fdisk` and the partition table count in | 512 bytes |
| **Physical block** | what the disk really reads or writes in a single operation (see [storage](/?c=infrastructure-devops&s=systemes-d-exploitation&p=composants-dun-ordinateur-et-demarrage)) | 4 KiB, i.e. 8 sectors |
| **Filesystem block** | the storage unit of the **filesystem** (the way a partition organizes its files, for example `ext4`) | 4 KiB |

A partition is **aligned** when its first sector (its `Start` column) falls on the start of a physical block. By convention, we aim for a multiple of **2048 sectors**, i.e. 1 MiB: it is also a multiple of 8 sectors, hence of the size of a physical block, and it is the value `fdisk` proposes by default.

```text
Example on an imaginary disk (8 sectors per physical block):

ALIGNED partition (start at sector 8, a multiple of 8)
physical block:   |   block 1  |   block 2  |   block 3  |
filesystem block: |    FS 0    |    FS 1    |    FS 2    |
→ one filesystem block = one physical block: 1 write

MISALIGNED partition (start at sector 5)
physical block:   |   block 1  |   block 2  |   block 3  |
filesystem block:      |    FS 0    |    FS 1    |    FS 2    |
→ every filesystem block overlaps 2 physical blocks
```

In the misaligned case, writing a single filesystem block forces the disk to **read** the two physical blocks involved, modify the relevant part, then **rewrite** both: three to four operations instead of one. Nothing crashes and the data stays correct: the loss is in performance, and it is not visible in everyday use.

### Checking a start

```bash
sudo fdisk -l /dev/sdb          # partition table of disk sdb (Start in sectors)
echo $(( 73402368 % 2048 ))     # %: remainder of the division; 0 = multiple of 2048, aligned
echo $(( 73402369 % 2048 ))     # remainder 1: start shifted by one sector, so not aligned
```

| Start | Remainder of the division by 2048 | Verdict |
|---|---|---|
| 2048 | 0 | aligned |
| 10487808 | 0 | aligned |
| 73402368 | 0 | aligned |
| 73402369 | 1 | shifted by one sector |
| 63 (historical start inherited from DOS) | 63 | misaligned |

### When alignment is decided

Alignment is fixed **when the partition table is created**: it is the table that records the `Start` values. Formatting (`mkfs`), mounting or copying files moves no start: you can see it by running `fdisk -l` again before and after a `mkfs`, the `Start` values do not change. So it is before formatting that you must check.

The start proposed by default by `fdisk` is convenient but not infallible (a disk prepared with an old tool can make it propose `63`): accept it, then check the `Start` column.

### Fixing a misalignment: delete, recreate, reformat

Moving the start of a partition changes where each structure of the filesystem is located, because they are all located **from the start of the partition**. For example, the `ext4` **superblock** (the area that describes the filesystem: size, type, magic number `0xEF53`) is 1024 bytes, i.e. 2 sectors, from the start. Shifting the partition by one sector makes it read in the wrong place: the old filesystem becomes unreadable, and it must be recreated with `mkfs`.

| Partition | Start before | Start after | What `fdisk` reports when recreating |
|---|---|---|---|
| `sdb3` | 10487808 | 10487808 (unchanged) | `ext4` signature detected: it offers to wipe it |
| `sdb4` | 73402369 | 73402368 | nothing: it looks for the superblock 2 sectors after the **new** start, i.e. one sector before the one of the old filesystem |

A signature that is no longer detected does not mean the old data has disappeared: it is still on the disk until `mkfs`.

> **Limits:**
> - Realigning a partition that already contains files requires deleting it, recreating it and reformatting it: the files are lost without a backup. Hence the value of checking **before** putting anything on it.
> - On a virtual disk (for example a `QEMU` virtual machine), `fdisk` often reports 512-byte sectors, both logical and physical: the gain is not measured there. Keeping the 1 MiB alignment remains a cheap habit that avoids the problem on a real disk.
> - Alignment does not fix everything: it does not improve the disk's base speed, it only avoids losing some of it.

## Mounting partitions: order matters

A folder that receives a mount is called the mount point. You mount with the [`mount`](https://man7.org/linux/man-pages/man8/mount.8.html) command, and `sudo` runs it with administrator rights (see [sudo](/?c=infrastructure-devops&s=administration-systeme&p=durcissement-ssh-sudo-mots-de-passe)). Commands are typed in [a terminal](/?c=fondamentaux&s=bases-de-l-informatique&p=le-terminal).

The parent folder is mounted **before** the child, and the child's host folder is created **inside the already mounted partition**. Example: preparing the tree of a system in `/mnt`, a folder meant for temporary mounts.

```bash
sudo mount /dev/sda3 /mnt        # 1. the parent: the future root appears in /mnt
sudo mkdir /mnt/boot             # 2. creates the host folder, written INSIDE sda3
sudo mount /dev/sda1 /mnt/boot   # 3. the child: /boot appears in this folder
```

| Rule | Consequence if ignored |
|---|---|
| Parent before child | mounting `sda3` on `/mnt` after `sda1` on `/mnt/boot` hides the latter mount |
| A mount **hides** what is underneath | the files already present in the folder stay on disk but become invisible, and still take up space |
| The list of mounts lives in RAM | it disappears at shutdown: if a partition is not mounted again, you write without seeing it into the empty folder of the parent partition |

### Finding which partition holds a folder

```bash
df -h /srv/data     # disk that holds this path; -h gives readable sizes (GiB...)
ls -di /srv/data    # -i shows the inode number; -d targets the folder, not its content
```

| Command | What you read |
|---|---|
| [`df`](https://man7.org/linux/man-pages/man1/df.1.html) | the partition (`Filesystem` column), its free space and its mount point (`Mounted on`) |
| [`ls`](https://man7.org/linux/man-pages/man1/ls.1.html) | the **inode**: the number that identifies a file or folder inside a filesystem |

Two paths designate the same folder if they have the same inode number **and** the same partition (two partitions can reuse the same number). Before and after a mount, the number of the same path changes: on `ext4`, the root of a partition carries number 2.

### Emptying a hidden folder: the "bind" mount

A **bind** mount makes a folder appear at a second place. Applied to `/`, it shows the root partition **without** the mounts placed over it: the hidden files become visible again.

```bash
sudo mkdir /mnt/under              # creates an empty host folder
sudo mount --bind / /mnt/under     # shows the root partition alone at this place
ls -a /mnt/under/srv/data          # -a shows everything: the content hidden under the mount
sudo rm /mnt/under/srv/data/forgotten.txt   # deletes the forgotten file (definitive)
sudo umount /mnt/under             # removes the bind mount (umount: unmount)
sudo rmdir /mnt/under              # deletes the host folder, empty again
```

What you delete via `/mnt/under` is really deleted from the root: check that the path does start with `/mnt/under` before `rm`.

## The fstab file: the boot-time mounts

A mount made by hand disappears at shutdown. [`/etc/fstab`](https://man7.org/linux/man-pages/man5/fstab.5.html) (*filesystem table*) lists what the system mounts at boot: one line per mount, six fields separated by spaces.

```text
# source    folder             type     options              dump  fsck
/dev/sda3   /                  ext4     defaults             0     1
/dev/sda1   /boot              ext4     defaults             0     2
/dev/sda2   none               swap     defaults             0     0
proc        /proc              proc     nosuid,noexec,nodev  0     0
debugfs     /sys/kernel/debug  debugfs  defaults             0     0
```

Lines starting with `#` are comments, ignored. In order:

| No. | Field | Content |
|---|---|---|
| 1 | source | a partition (`/dev/sda3`, or its `UUID=...` identifier, which does not change when the order of disks changes); for a **virtual** filesystem (built by the kernel, without a disk), a simple name, often that of the type |
| 2 | folder | the mount point; `none` for swap |
| 3 | type | `ext4`, `swap`, `proc`... |
| 4 | options | mount settings, separated by commas (`defaults`: the usual settings) |
| 5 | [`dump`](https://dump.sourceforge.io/) | backup by the `dump` tool; `0`: ignore |
| 6 | [`fsck`](https://man7.org/linux/man-pages/man8/fsck.8.html) order (filesystem check at boot) | `1` for the root, `2` for the other partitions, `0` to never check (hence `0` for a virtual system) |

Three options limit what a partition is allowed to do:

| Option | Effect |
|---|---|
| `nosuid` | ignores the special launch permissions that make a program run with its owner's rights (see [SUID](/?c=securite&s=securite-offensive&p=escalade-de-privileges)) |
| `noexec` | forbids running programs from this partition |
| `nodev` | ignores the device files (like those of `/dev`) found on it |

The word `nodev` has a second meaning in `/proc/filesystems`, the list of types the kernel knows:

| Where you read `nodev` | Meaning |
|---|---|
| in `/proc/filesystems` | "no disk behind": a fact about the type |
| in the `fstab` options | a mount setting: a choice |

### Testing fstab: mount -a then reboot

```bash
sudo mount -a          # mounts what fstab lists and isn't yet (except noauto option)
findmnt /srv/data      # shows the mount of this folder; no output: nothing is mounted there
```

| Test | What it proves |
|---|---|
| `mount -a` | the line allows mounting **now** |
| reboot then [`findmnt`](https://man7.org/linux/man-pages/man8/findmnt.8.html) `/srv/data` | the mount happens **at boot** |

An `fstab` line is not a command. Typed in a terminal, it runs, if it exists, the program named by its first word: the `debugfs` line above would run [`debugfs`](https://man7.org/linux/man-pages/man8/debugfs.8.html), an inspection tool for `ext4` disks, with the other fields as arguments.

## Encrypting a partition

An encrypted partition protects its content if the physical disk is stolen or accessed outside the normal system (booting from another USB drive, disk removed and plugged in elsewhere): without the decryption key, its content stays unreadable. **LUKS** (*Linux Unified Key Setup*) is the Linux standard for this kind of encryption, usually prompted for at boot as a passphrase.

## LVM: a layer of flexibility between the disk and the partitions

Classic partitioning fixes the size of each partition **at install time**: growing it later is risky (often requires moving data around). **LVM** (*Logical Volume Manager*) adds an abstraction layer that makes this size adjustable after the fact:

| LVM level | Role |
|---|---|
| Physical Volume (PV) | A partition or an entire disk, as seen by LVM |
| Volume Group (VG) | A "pool" of space, formed by combining one or more PVs |
| Logical Volume (LV) | A portion of the VG, used like a classic partition (formatted, mounted) |

```text
Physical disk --> Physical Volume (PV) --\
Physical disk --> Physical Volume (PV) ----> Volume Group (VG)
                                                        |
                                             Logical Volumes (LV)
                                               /     (LV mounted on /)
                                               /home (LV mounted on /home)
```

A logical volume can be grown by drawing on the volume group's remaining free space, with no reinstallation or physical data movement needed: this flexibility justifies LVM even on a single server, not just in a multi-disk setup.

> **Note:** LVM and encryption combine by stacking layers: the physical disk is first encrypted with LUKS, then LVM is configured **on top of** that already-encrypted volume. Every logical volume then inherits the encryption without having to configure it individually.

## Pitfalls

| Pitfall | The reality |
|---|---|
| A single large `/` partition, without thinking about the split | an incident (logs filling up the disk, for instance) affects the whole system rather than an isolated zone |
| A shifted `Start` (for example `73402369`) | nothing crashes, but every write touches two physical blocks |
| Confusing `/dev/sda3` and `/` | the first is a partition, the second a folder where it is mounted |
| Confusing the two `root` of `grub.cfg` | one is the partition read by GRUB, the other the root mounted by the kernel |
| Mounting the child before the parent | mounting the parent hides the child's |
| Writing into a folder whose partition is not mounted | the files go to the parent partition, then are hidden at the next mount |
| Believing `mount -a` is enough to validate `fstab` | only a reboot followed by `findmnt` proves it |
| Typing an `fstab` line in a terminal | it can launch a program instead of mounting anything |

## Best practices

| Practice | Reason |
|---|---|
| Plan at least 2 partitions from installation (`/` and `/home`, or `/` and `/boot`) | an incident stays isolated |
| Check every `Start` (remainder of the division by 2048 equal to 0) before formatting | fixing it later requires reformatting |
| Use LVM | sizes stay adjustable without reinstalling |
| Stack LVM on top of a volume encrypted with LUKS, rather than the reverse | each logical volume is encrypted without individual setup |
| Check a folder's partition with `df -h` before writing a lot into it | a missing mount shows up immediately |
| After changing `fstab`: `mount -a`, reboot, `findmnt` | errors appear while you are working on it |

## Key Takeaways

| | |
|---|---|
| **Partitions** | They split a disk into independent zones. Classic ones: `/boot` (kernel and loader), swap (RAM extension), `/usr/src` (kernel sources). |
| **Alignment** | Start multiple of 2048 sectors, decided when the table is created. |
| **Mounting** | Parent before child; a mount hides what is underneath; the state lives in RAM. `df -h`, `ls -di` and a bind mount help find your way. |
| **fstab** | Six fields: source, folder, type, options, `dump`, `fsck` order. |
| **Encryption and LVM** | LUKS encrypts a partition; LVM adds a layer (PV, VG, LV) that makes sizes adjustable after installation. |
| **Tools you can use** | `fdisk`, `mount`, `df`, `findmnt`, LUKS, LVM (`pvcreate`, `vgcreate`, `lvcreate`). |
