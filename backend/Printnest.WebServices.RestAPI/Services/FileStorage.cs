using Printnest.Common;

namespace Printnest.WebServices.RestAPI.Services;

/// <summary>Validates and stores uploads. Artwork is private (served only through the authorised API); site images are public under /media.</summary>
public static class FileStorage
{
    private static readonly Dictionary<string, byte[][]> Signatures = new()
    {
        [".pdf"] = new[] { "%PDF"u8.ToArray() },
        [".ai"] = new[] { "%PDF"u8.ToArray(), "%!PS"u8.ToArray() },
        [".png"] = new[] { new byte[] { 0x89, 0x50, 0x4E, 0x47 } },
        [".jpg"] = new[] { new byte[] { 0xFF, 0xD8, 0xFF } },
        [".jpeg"] = new[] { new byte[] { 0xFF, 0xD8, 0xFF } },
        [".psd"] = new[] { "8BPS"u8.ToArray() },
        [".cdr"] = new[] { "RIFF"u8.ToArray() },
        [".webp"] = new[] { "RIFF"u8.ToArray() }
    };
    private static readonly string[] ArtworkExt = { ".pdf", ".ai", ".png", ".jpg", ".jpeg", ".psd", ".cdr" };
    private static readonly string[] ImageExt = { ".png", ".jpg", ".jpeg", ".webp" };

    public static string ArtworkDir => Path.Combine(AppConfig.UploadDirectory, "artwork");
    public static string PublicDir => Path.Combine(AppConfig.UploadDirectory, "public");

    public static string ContentType(string ext) => ext switch
    {
        ".pdf" or ".ai" => "application/pdf", ".png" => "image/png", ".jpg" or ".jpeg" => "image/jpeg", ".webp" => "image/webp",
        ".psd" => "image/vnd.adobe.photoshop", _ => "application/octet-stream"
    };

    /// <summary>Saves the upload if valid. Returns (storedName, extension, error).</summary>
    public static async Task<(string? stored, string ext, string? error)> SaveAsync(IFormFile? file, bool publicImage)
    {
        if (file is null || file.Length == 0) return (null, "", "Choose a file to upload.");
        var max = (publicImage ? 5 : AppConfig.MaxUploadMb) * 1024L * 1024L;
        if (file.Length > max) return (null, "", $"File is too large. Maximum size is {max / 1024 / 1024} MB.");
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!(publicImage ? ImageExt : ArtworkExt).Contains(ext))
            return (null, ext, "Unsupported file type. Allowed: " + string.Join(", ", publicImage ? ImageExt : ArtworkExt));

        var header = new byte[8];
        await using (var s = file.OpenReadStream()) { await s.ReadExactlyAsync(header.AsMemory(0, (int)Math.Min(8, file.Length))); }
        if (!Signatures[ext].Any(sig => header.Take(sig.Length).SequenceEqual(sig))) return (null, ext, "File content does not match its type.");

        var dir = publicImage ? PublicDir : ArtworkDir;
        Directory.CreateDirectory(dir);
        var stored = Guid.NewGuid().ToString("N") + ext;   // never use the client-supplied name on disk
        await using (var fs = File.Create(Path.Combine(dir, stored))) { await file.CopyToAsync(fs); }
        return (stored, ext, null);
    }
}
